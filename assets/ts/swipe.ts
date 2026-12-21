/** Called with the new index after a swipe. */
export interface ISwipeFunc {
  (index: number): void;
}

export default class SwipeNav {
  private swipeElement: HTMLElement;
  private swipeThreshold: number;
  private disabledElements: Array<string>;
  private startX: number;
  private endX: number;
  private minIndex: number;
  private maxIndex: number;
  private currentIndex: number;
  private swipeFunc: ISwipeFunc;

  constructor(
    elementId: string,
    swipeThreshold: number = 100,
    disabledElements: string[] = [],
    currentIndex: number,
    minIndex: number,
    maxIndex: number,
    swipeFunc: ISwipeFunc,
  ) {
    const swipeElement = document.getElementById(elementId);
    if (swipeElement === null) {
      throw new Error(`${elementId} was not found`);
    }
    this.swipeElement = swipeElement;
    this.swipeThreshold = swipeThreshold;
    this.disabledElements = disabledElements;
    this.startX = 0;
    this.endX = 0;
    this.minIndex = minIndex;
    this.maxIndex = maxIndex;
    this.currentIndex = 0;
    this.swipeFunc = swipeFunc;

    this.swipeElement.addEventListener("touchstart", this.touchStart.bind(this), false);

    this.swipeElement.addEventListener("touchmove", this.touchMove.bind(this), false);
    this.swipeElement.addEventListener("touchend", this.touchEnd.bind(this), false);
  }

  private static tagName = (element: HTMLElement): string => {
    return element.tagName.toLowerCase();
  };

  private isDisabledElement = (element: HTMLElement): boolean => {
    if (this.disabledElements.includes(SwipeNav.tagName(element))) {
      return true;
    }
    return false;
  };

  /** Records where the touch started, or 0 on a disabled element. */
  private touchStart = (event: TouchEvent) => {
    const touch = event.targetTouches[0];
    const targetElement = touch.target as HTMLElement;

    if (this.isDisabledElement(targetElement)) {
      this.startX = 0;
    } else {
      this.startX = touch.pageX;
    }
  };

  /** Records where the touch is now, or 0 on a disabled element. */
  private touchMove = (event: TouchEvent) => {
    const touch = event.targetTouches[0];
    const targetElement = touch.target as HTMLElement;

    if (this.isDisabledElement(targetElement)) {
      this.endX = 0;
    } else {
      this.endX = touch.pageX;
    }
  };

  /** A swipe past the threshold steps the index, if that stays in range. */
  private touchEnd = () => {
    // 0 marks a touch on a disabled element
    if (this.endX !== 0 && this.startX !== 0) {
      if (this.endX - this.startX > this.swipeThreshold) {
        // Swipe right
        if (this.currentIndex > this.minIndex) {
          this.currentIndex -= 1;
          this.swipeFunc(this.currentIndex);
        }
      } else if (this.startX - this.endX > this.swipeThreshold) {
        // Swipe left
        if (this.currentIndex < this.maxIndex) {
          this.currentIndex += 1;
          this.swipeFunc(this.currentIndex);
        }
      }
    }

    this.startX = 0;
    this.endX = 0;
  };
}
