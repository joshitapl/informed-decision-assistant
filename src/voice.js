// Conservative command routing. An utterance mentioning a command is not a command.
const aliases = {
  next: ["next", "next clause", "அடுத்து", "அடுத்த விதி"],
  previous: ["previous", "previous clause", "back", "முந்தைய விதி", "பின்னால்"],
  repeat: ["repeat", "repeat that", "மீண்டும்", "மீண்டும் சொல்"],
  slower: ["slower", "speak slower", "மெதுவாக", "மெதுவாக சொல்"],
  explain: ["explain again", "மீண்டும் விளக்கு"],
  confirm: ["confirm", "yes confirm", "உறுதி", "உறுதிப்படுத்து"],
  skip: ["skip", "skip this clause", "தவிர்", "இந்த விதியை தவிர்"],
  report: ["show report", "show my report", "அறிக்கை", "அறிக்கையைக் காட்டு"],
  sample: ["load sample", "sample agreement", "மாதிரி ஒப்பந்தம்"],
  begin: ["begin", "start learning", "தொடங்கு"],
  submit: ["check my understanding", "submit answer", "பதிலைச் சரிபார்"],
  english: ["english", "switch to english", "ஆங்கிலம்"],
  tamil: ["tamil", "தமிழ்", "தமிழுக்கு மாறு"],
  emi: ["calculate emi", "calculate my emi", "தவணையைக் கணக்கிடு"],
  missed: [
    "what if i miss two emis",
    "simulate two missed payments",
    "இரண்டு தவணைகள் தவறினால் என்ன ஆகும்",
  ],
  stop: ["stop", "stop speaking", "நிறுத்து"],
};
export function normalizeSpeech(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/[.!?।]+$/u, "")
    .replace(/\s+/g, " ")
    .trim();
}
export function voiceIntent(text) {
  const value = normalizeSpeech(text);
  for (const [command, forms] of Object.entries(aliases))
    if (forms.includes(value)) return { type: "command", command };
  const questions = [
    [
      "principal",
      /^(?:how much (?:am i borrowing|is the loan)|what is (?:the principal|the loan amount)|கடன் தொகை எவ்வளவு)$/u,
    ],
    [
      "interest_rate",
      /^(?:what is (?:the interest rate|my interest rate)|how much interest do i pay|வட்டி விகிதம் என்ன)$/u,
    ],
    [
      "emi",
      /^(?:what is (?:my|the) emi|how much do i pay (?:each month|monthly)|மாத தவணை எவ்வளவு)$/u,
    ],
    [
      "tenure",
      /^(?:how long (?:is the loan|do i repay)|what is the tenure|கடன் காலம் என்ன)$/u,
    ],
    [
      "processing_fee",
      /^(?:what is the processing fee|செயலாக்கக் கட்டணம் எவ்வளவு)$/u,
    ],
    [
      "late_fee",
      /^(?:what happens if i miss (?:an emi|a payment)|what is the late fee|தவணை தவறினால் என்ன ஆகும்)$/u,
    ],
    [
      "prepayment",
      /^(?:can i (?:prepay|pay early)|what is the prepayment charge|முன்கூட்டிச் செலுத்தலாமா)$/u,
    ],
    [
      "collateral",
      /^(?:do i need collateral|is collateral required|பிணையம் தேவையா)$/u,
    ],
  ];
  for (const [clauseId, pattern] of questions)
    if (pattern.test(value)) return { type: "question", clauseId };
  if (
    /\?$|^(what|why|how|can|is|do|will)\b/i.test(text.trim()) ||
    /என்ன|எப்படி|எவ்வளவு|ஏன்/u.test(value)
  )
    return { type: "unsupported-question" };
  return { type: "answer" };
}
export function needsCarefulReadback(text, confidence) {
  return (
    !Number.isFinite(confidence) ||
    confidence <= 0.6 ||
    /[\d₹%]|percent|rupees|thousand|lakh|date|சதவீதம்|ரூபாய்|ஆயிரம்|தேதி/i.test(
      text,
    )
  );
}
export function speechError(code, lang = "en") {
  const kind = [
    "not-allowed",
    "service-not-allowed",
    "NotAllowedError",
  ].includes(code)
    ? "denied"
    : ["unsupported", "language-not-supported"].includes(code)
      ? "unsupported"
      : code === "network"
        ? "network"
        : ["audio-capture", "NotFoundError", "NotReadableError"].includes(code)
          ? "device"
          : "unclear";
  const messages = {
    en: {
      denied:
        "Microphone permission was denied. Use text or allow the microphone in browser settings, then retry.",
      unsupported:
        "Speech recognition is unavailable for this browser or language. Use text or tap controls.",
      network:
        "The browser speech service could not connect. Your document and progress are safe. Use text or retry.",
      device:
        "The microphone is missing or busy. Check your device, or use text.",
      unclear:
        "I could not hear a clear final response. Please retry in a quieter place, edit the transcript, or use text.",
    },
    ta: {
      denied:
        "மைக்ரோஃபோன் அனுமதி மறுக்கப்பட்டது. உரையைப் பயன்படுத்தவும் அல்லது உலாவி அமைப்பில் அனுமதித்து மீண்டும் முயலவும்.",
      unsupported:
        "இந்த உலாவி அல்லது மொழியில் குரல் அறிதல் கிடைக்கவில்லை. உரை அல்லது பொத்தான்களைப் பயன்படுத்தவும்.",
      network:
        "உலாவியின் குரல் சேவையுடன் இணைக்க முடியவில்லை. ஆவணமும் முன்னேற்றமும் பாதுகாப்பாக உள்ளன. உரையைப் பயன்படுத்தவும்.",
      device:
        "மைக்ரோஃபோன் கிடைக்கவில்லை அல்லது வேறு செயலி பயன்படுத்துகிறது. உரையைப் பயன்படுத்தலாம்.",
      unclear:
        "தெளிவான இறுதிப் பதில் கிடைக்கவில்லை. அமைதியான இடத்தில் மீண்டும் முயலவும் அல்லது உரையைத் திருத்தவும்.",
    },
  };
  return {
    message: (messages[lang] || messages.en)[kind],
    fallback: ["denied", "unsupported", "device"].includes(kind),
  };
}
export const voiceCopy = {
  en: {
    onboarding:
      "Welcome to IDA. This is an educational aid for synthetic loan examples, not financial advice. Say English or Tamil to choose a language, then say load sample. You can say next, previous, repeat, slower, explain again, confirm, skip, or show report. Tap Interrupt and speak to stop my voice. Every financial value and answer needs confirmation.",
    ready:
      "Say load sample to begin, or use the upload button for a synthetic document.",
    confirm:
      "Please check the exact value against the source. Say confirm to accept, or edit it on screen.",
    heard:
      "I heard the following. Check every amount, date and percentage. Edit on screen if needed, then say confirm.",
    accepted:
      "Transcript confirmed. Say check my understanding to submit, or tap the button.",
    unsupported:
      "I can answer a limited set of questions about confirmed loan terms. Please ask about the amount, interest, EMI, tenure, fees, prepayment or collateral. I will not guess.",
    unverified:
      "That term is not confirmed. Open its clause and confirm the value first.",
    idle: "Idle",
    listening: "Listening",
    processing: "Processing",
    speaking: "Speaking",
  },
  ta: {
    onboarding:
      "IDA-விற்கு வரவேற்கிறோம். இது மாதிரி கடன் ஆவணங்களுக்கான கல்வி உதவி; நிதி ஆலோசனை அல்ல. மொழிக்கு தமிழ் அல்லது ஆங்கிலம் என்று சொல்லுங்கள். பிறகு மாதிரி ஒப்பந்தம் என்று சொல்லுங்கள். அடுத்து, முந்தைய விதி, மீண்டும், மெதுவாக, மீண்டும் விளக்கு, உறுதி, தவிர் அல்லது அறிக்கை என்று கூறலாம். குரலை இடைமறிக்க பொத்தானை அழுத்துங்கள். தொகையும் பதிலும் உறுதிப்படுத்தப்பட வேண்டும்.",
    ready:
      "தொடங்க மாதிரி ஒப்பந்தம் என்று சொல்லுங்கள். மாதிரி ஆவணத்தை பதிவேற்ற பொத்தானையும் பயன்படுத்தலாம்.",
    confirm:
      "அசல் விதியுடன் தொகையைச் சரிபாருங்கள். ஏற்க உறுதி என்று சொல்லுங்கள் அல்லது திரையில் திருத்துங்கள்.",
    heard:
      "நான் கேட்டது இதுதான். தொகை, தேதி, சதவீதம் அனைத்தையும் சரிபாருங்கள். தேவைப்பட்டால் திருத்தி உறுதி என்று சொல்லுங்கள்.",
    accepted:
      "உரை உறுதிப்படுத்தப்பட்டது. சமர்ப்பிக்க பதிலைச் சரிபார் என்று சொல்லுங்கள் அல்லது பொத்தானை அழுத்துங்கள்.",
    unsupported:
      "உறுதிப்படுத்தப்பட்ட கடன் விதிகள் பற்றிய சில கேள்விகளுக்கே பதில் அளிக்க முடியும். தொகை, வட்டி, தவணை, காலம், கட்டணம், முன்கூட்டிச் செலுத்துதல் அல்லது பிணையம் பற்றி கேளுங்கள். ஊகிக்க மாட்டேன்.",
    unverified:
      "இந்த விவரம் உறுதிப்படுத்தப்படவில்லை. அதன் விதியைத் திறந்து முதலில் உறுதிப்படுத்தவும்.",
    idle: "தயார்",
    listening: "கேட்கிறது",
    processing: "செயலாக்குகிறது",
    speaking: "பேசுகிறது",
  },
};
