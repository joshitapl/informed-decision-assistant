const labels = {
  emi: ["Calculated EMI", "கணக்கிட்ட மாத தவணை"],
  printed_emi: ["Printed EMI", "ஆவணத்தில் உள்ள தவணை"],
  emi_difference: [
    "Calculated minus printed EMI",
    "கணக்கிட்ட மற்றும் அச்சிட்ட தவணையின் வேறுபாடு",
  ],
  total_payable: [
    "Calculated repayment (excludes fees)",
    "கணக்கிட்ட மொத்த திருப்பிச் செலுத்தல் (கட்டணங்கள் தவிர)",
  ],
  total_interest: ["Calculated interest", "கணக்கிட்ட வட்டி"],
  processing_fee: ["One-time processing fee", "ஒருமுறை செயலாக்கக் கட்டணம்"],
  net_disbursal: ["Net disbursal", "கிடைக்கும் கடன் தொகை"],
  fixed_fee_total: ["Fixed late fees", "நிலையான தாமதக் கட்டணங்கள்"],
  interest_total: ["Overdue interest", "நிலுவை வட்டி"],
  prepayment_charge: ["Prepayment charge", "முன்கூட்டிச் செலுத்தும் கட்டணம்"],
  principal_plus_charge: [
    "Principal plus charge (not a settlement quote)",
    "அசல் மற்றும் கட்டணம் (இறுதித் தீர்வுத் தொகை அல்ல)",
  ],
};
export default function FinancialResult({ result, type, lang }) {
  if (!result) return null;
  const tamil = lang === "ta";
  const fields =
    type === "emi"
      ? [
          "emi",
          "printed_emi",
          "emi_difference",
          "total_payable",
          "total_interest",
          "processing_fee",
          "net_disbursal",
        ]
      : type === "missed"
        ? ["fixed_fee_total", "interest_total"]
        : ["prepayment_charge", "principal_plus_charge"];
  return (
    <section
      className="financial-result"
      aria-live="polite"
      aria-label={tamil ? "கணக்கீட்டு முடிவு" : "Calculation result"}
    >
      {result.error || result.message ? (
        <>
          <p className="error-state">
            {tamil
              ? "தகவல் போதவில்லை அல்லது கணக்கிட முடியவில்லை. அசல் விவரங்களை உறுதிசெய்து மீண்டும் முயலவும்."
              : "Calculation unavailable. Review the confirmed source details and try again."}
          </p>
          <p lang="en">{result.error || result.message}</p>
        </>
      ) : (
        <>
          <dl>
            {fields.map((key) => (
              <div key={key}>
                <dt>{labels[key][tamil ? 1 : 0]}</dt>
                <dd>
                  {result[key] == null
                    ? tamil
                      ? "தகவல் இல்லை"
                      : "Unknown / not verified"
                    : `₹${Number(result[key]).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                </dd>
              </div>
            ))}
          </dl>
          {result.emi_discrepancy && (
            <p className="error-state">
              {tamil
                ? "தவணைத் தொகைகளில் வேறுபாடு உள்ளது. கடன் வழங்குநரிடம் விளக்கம் கேளுங்கள்."
                : "EMI discrepancy: ask the lender to explain the difference."}
            </p>
          )}
          <p>
            {tamil
              ? "உறுதிசெய்த விதிகளும் நீங்கள் உள்ளிட்ட கற்பனைச் சூழலும் மட்டுமே பயன்படுத்தப்பட்டன. தெரியாத கட்டணங்கள் பூஜ்ஜியம் அல்ல. இது நிதி ஆலோசனை அல்ல."
              : "Uses confirmed terms and your hypothetical inputs only. Unknown charges are not zero. This is not financial advice."}
          </p>
          <h4>
            {tamil
              ? "சூத்திரம், அனுமானங்கள் மற்றும் வரம்புகள்"
              : "Formula, assumptions and limitations"}
          </h4>
          <p className="source-language-note">
            {tamil
              ? "சேவையகம் வழங்கிய கணக்கீட்டுக் குறிப்புகள் அசல் ஆங்கிலத்தில் கீழே உள்ளன."
              : "Calculation notes are shown as returned by the deterministic service."}
          </p>
          {[
            result.formula,
            result.rounding,
            result.limitation,
            ...(result.assumptions || []),
          ]
            .filter(Boolean)
            .map((text, i) => (
              <p lang="en" key={i}>
                {text}
              </p>
            ))}
          {result.source_text && <blockquote>{result.source_text}</blockquote>}
        </>
      )}
    </section>
  );
}
