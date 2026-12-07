export function speak(text: string, showToast: (message: string) => void, onEnd?: () => void) {
  if (!window.speechSynthesis) {
    showToast("Trình duyệt này không hỗ trợ đọc nội dung mẫu.");
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = .88;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  window.speechSynthesis.speak(utterance);
}
