import SwipeNav, { ISwipeFunc } from "./swipe";
import { FormWorkerData, RequestContact, ResponseData } from "./interfaces";

const API_CONTACT = "/api/contact";

const LEFT_ARROW = "ArrowLeft";
const RIGHT_ARROW = "ArrowRight";

const ELEMENTS_ROTATE_DISABLED = ["input", "select", "button", "textarea", "label"];

const CONTACT_FORM_ID = "contact-form";
const CONTACT_FORM_BUTTON = "contact-submit";
const CUBE_ID = "content-cube";

// the same constant as formWorker.ts: importing it would bundle the worker and openpgp into this script
const FORM_WORKER_TARGET = "formWorker";

const FORM_RESET_TIMEOUT = 4000;
const SWIPE_NAVIGATION_THRESHOLD = 100;

const CLASS_SUCCESS = "success";
const CLASS_ERROR = "error";
const ERROR_MESSAGE_PREFIX = "Error!";
const DEFAULT_ERROR_MESSAGE = "Server issue. Please try again later.";

const MIN_SIDE = 0;
const MAX_SIDE = 3;
// The currently facing side of the content-cube
let currentSide = MIN_SIDE;

const CONTACT_BUTTON_TEXT = "Submit";

interface ContactForm extends HTMLFormElement {
  fullName: HTMLInputElement;
  email: HTMLInputElement;
  message: HTMLTextAreaElement;
}

/** Rotates the content cube to the given side, wrapping around at either end. */
const rotateTo: ISwipeFunc = (side: number) => {
  if (side == MAX_SIDE + 1) {
    side = MIN_SIDE;
  } else if (side == MIN_SIDE - 1) {
    side = MAX_SIDE;
  }

  if (side !== currentSide && side >= MIN_SIDE && side <= MAX_SIDE) {
    const nav = document.getElementById("nav");
    if (nav) {
      const navLists = nav.getElementsByTagName("ul");
      if (navLists.length !== 1) throw new Error("Expected only 1 navigation list");

      const navListElements = navLists[0].getElementsByTagName("li");

      const menuRadioArr = navListElements[side].getElementsByClassName("nav-radio");

      if (menuRadioArr.length !== 1) {
        throw new Error(`Expected 1 menu radio element, but got ${menuRadioArr.length}`);
      }

      const menuRadioElement = menuRadioArr[0];
      if (menuRadioElement instanceof HTMLInputElement) {
        menuRadioElement.checked = true;
      } else {
        throw new Error("Expected nav-radio element to be HTMLInputElement");
      }

      currentSide = side;

      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
  }
};

/** Puts the message on the button, then restores it after timeoutMs. */
const showStatusMessage = (
  message: string,
  statusClass: string,
  formButtonElement: HTMLButtonElement,
  timeoutMs: number,
) => {
  formButtonElement.classList.add(statusClass);
  formButtonElement.innerText = message;

  setTimeout(() => {
    formButtonElement.classList.remove(statusClass);
    formButtonElement.innerText = CONTACT_BUTTON_TEXT;
  }, timeoutMs);
};

const cube = document.getElementById(CUBE_ID);
if (cube) {
  new SwipeNav(
    CUBE_ID,
    SWIPE_NAVIGATION_THRESHOLD,
    ELEMENTS_ROTATE_DISABLED,
    currentSide,
    MIN_SIDE,
    MAX_SIDE,
    rotateTo,
  );
}

const contactForm = <ContactForm>document.getElementById(CONTACT_FORM_ID);
if (contactForm) {
  const contactFieldset = contactForm.querySelector("fieldset");
  const contactFormBtn = document.getElementById(CONTACT_FORM_BUTTON);

  if (contactFormBtn instanceof HTMLButtonElement && contactFieldset) {
    const workerPath = contactForm.dataset.worker;
    if (workerPath) {
      const formWorker = new Worker(workerPath);

      // the fieldset ships disabled in the template, until a worker is up
      contactFieldset.disabled = false;

      // the worker replies with the encrypted message
      formWorker.onmessage = async (event: MessageEvent) => {
        const contactData: RequestContact = { message: event.data as string };

        // re-enable the form for another try; its contents are only cleared on success
        contactFieldset.disabled = false;
        contactFormBtn.disabled = false;

        let message = DEFAULT_ERROR_MESSAGE;
        let statusClass = CLASS_ERROR;

        try {
          const response = await fetch(API_CONTACT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(contactData),
          });
          // the API's 400 and 415 replies have no JSON body
          const body = await response.text();
          const data: Partial<ResponseData> | undefined = body.startsWith("{") ? JSON.parse(body) : undefined;

          if (response.ok && data?.message) {
            message = data.message;
            statusClass = CLASS_SUCCESS;
            contactForm.reset();
          } else if (response.status < 500 && response.status !== 404 && data?.message) {
            message = data.message;
          }
        } catch {
          // a network failure leaves the default message
        }

        showStatusMessage(
          statusClass === CLASS_SUCCESS ? message : `${ERROR_MESSAGE_PREFIX} ${message}`,
          statusClass,
          contactFormBtn,
          FORM_RESET_TIMEOUT,
        );
      };

      contactForm.addEventListener("submit", (submitEvent) => {
        submitEvent.preventDefault();

        contactFieldset.disabled = true;
        contactFormBtn.disabled = true;

        const formWorkerData: FormWorkerData = {
          data: {
            name: contactForm.fullName.value,
            email: contactForm.email.value,
            message: contactForm.message.value,
          },
          target: FORM_WORKER_TARGET,
        };

        formWorker.postMessage(formWorkerData);
      });
    }
  }
}

/** Arrow keys rotate the cube, unless an input element has focus. */
document.addEventListener("keydown", (event: KeyboardEvent) => {
  const activeElement = document.activeElement;

  if (activeElement && ELEMENTS_ROTATE_DISABLED.indexOf(activeElement.tagName.toLowerCase()) == -1) {
    if (event.key === LEFT_ARROW) {
      if (currentSide > MIN_SIDE) {
        rotateTo(currentSide - 1);
      }
    } else if (event.key === RIGHT_ARROW) {
      if (currentSide < MAX_SIDE) {
        rotateTo(currentSide + 1);
      }
    }
  }
});
