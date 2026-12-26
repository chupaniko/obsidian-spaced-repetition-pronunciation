const { Notice, Plugin, setIcon } = require("obsidian");

const MODAL_ID = "sr-modal-view";
const CARD_VIEW = ".sr-card-container";

module.exports = class SpacedRepetitionPronunciation extends Plugin {
  onload() {
    this.observer = new MutationObserver(() => this.update());
    this.observeWindow();
    this.update();
  }

  onunload() {
    this.observer.disconnect();
    this.removeButton();
    this.stopSpeech();
  }

  observeWindow(modal = null, cardView = null) {
    this.observer.disconnect();
    this.modal = modal;
    this.cardView = cardView;

    if (!modal) {
      this.observer.observe(document.body, { childList: true, subtree: true });
      return;
    }

    // Obsidian may detach a wrapper rather than the card or the modal itself.
    for (let parent = (cardView ?? modal).parentElement; parent; parent = parent.parentElement) {
      this.observer.observe(parent, { childList: true });
    }

    if (cardView) {
      this.observer.observe(cardView, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["class"],
      });
    } else {
      this.observer.observe(modal, { childList: true, subtree: true });
    }
  }

  update() {
    let modal = this.modal;
    if (!modal?.isConnected) {
      modal = document.getElementById(MODAL_ID);
      if (this.modal && modal !== this.modal) {
        this.removeButton();
        this.stopSpeech();
      }
    }

    const cardView = modal?.querySelector(CARD_VIEW) ?? null;
    if (modal !== this.modal || cardView !== this.cardView) {
      this.observeWindow(modal, cardView);
    }
    const prompt = cardView ? this.getEnglishPrompt(cardView) : null;
    if (this.button && this.button.parentElement === prompt) return;
    this.removeButton();
    if (!prompt) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "clickable-icon sr-pronunciation-button";
    button.setAttribute("aria-label", "Произнести по-английски");
    button.title = "Произнести по-английски";
    setIcon(button, "lucide-volume-2");
    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") event.stopPropagation();
    });
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const text = prompt.textContent.trim();
      if (text) this.speak(text);
    });
    this.button = button;
    prompt.append(button);
  }

  getEnglishPrompt(cardView) {
    if (cardView.classList.contains("sr-is-hidden")) return null;

    // Both supported versions show the note basename first in the context.
    const context = cardView.querySelector(".sr-context")?.textContent.trim();
    if (context !== "english" && !context?.startsWith("english > ")) return null;

    const content = cardView.querySelector(".sr-content");
    let prompt = content?.firstElementChild;
    if (prompt?.classList.contains("sr-context")) prompt = prompt.nextElementSibling;
    if (prompt?.tagName !== "P" || prompt.querySelector(".cloze-input, .cloze-answer")) return null;

    const letters = prompt.textContent.match(/\p{L}/gu);
    if (!letters?.length || letters.some((letter) => !/\p{Script=Latin}/u.test(letter))) return null;
    return prompt;
  }

  removeButton() {
    this.button?.remove();
    this.button = null;
  }

  stopSpeech() {
    if (!this.utterance) return;
    this.utterance = null;
    window.speechSynthesis.cancel();
  }

  speak(text) {
    const { speechSynthesis, SpeechSynthesisUtterance } = window;
    if (!speechSynthesis || !SpeechSynthesisUtterance) {
      new Notice("Системная озвучка недоступна на этом устройстве.");
      return;
    }

    this.stopSpeech();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.onend = () => {
      if (this.utterance === utterance) this.utterance = null;
    };
    utterance.onerror = ({ error }) => {
      if (this.utterance !== utterance) return;
      this.utterance = null;
      if (error !== "canceled" && error !== "interrupted") {
        new Notice("Не удалось воспроизвести системный голос для английского языка.");
      }
    };
    this.utterance = utterance;
    speechSynthesis.speak(utterance);
  }
};
