type PaymentRequestNotification = {
  id: number;
  type: "deposit" | "withdraw";
  memberName: string;
  memberEmail: string;
  memberCode: string;
  channelName: string;
  network: string;
  amount: number;
  fee: number;
  netAmount: number;
  senderAddress?: string | null;
  receiverAddress?: string | null;
  reference?: string | null;
  adminUrl: string;
};

const DEFAULT_ADMIN_NOTIFICATION_EMAIL = "lunabennetiseya@gmail.com";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function usd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

/**
 * Send one transactional email to the site administrator.
 * Email delivery is optional and must never block the member's request.
 */
export async function sendPaymentRequestNotification(
  request: PaymentRequestNotification
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "NOVA PAY <onboarding@resend.dev>";
  const to =
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
    DEFAULT_ADMIN_NOTIFICATION_EMAIL;

  if (!apiKey) {
    console.info(
      "Admin email notification skipped: RESEND_API_KEY is not configured."
    );
    return false;
  }

  const isDeposit = request.type === "deposit";
  const title = isDeposit ? "Nouveau dépôt à vérifier" : "Nouvelle demande de retrait";
  const amountLabel = isDeposit
    ? usd(request.amount)
    : `${usd(request.amount)} · net à payer ${usd(request.netAmount)}`;
  const addressLabel = isDeposit ? "Adresse expéditrice" : "Adresse de réception";
  const address = isDeposit
    ? request.senderAddress || "—"
    : request.receiverAddress || "—";
  const reference = request.reference || "—";
  const subject = `[NOVA PAY] ${title} · ${usd(request.amount)}`;

  const details: Array<[string, string]> = [
    ["Demande", `#${request.id}`],
    ["Membre", `${request.memberName} (${request.memberCode})`],
    ["E-mail membre", request.memberEmail],
    ["Montant", amountLabel],
    ["Canal", request.channelName],
    ["Réseau", request.network || "—"],
    [addressLabel, address],
    [isDeposit ? "TXID / référence" : "Frais (5 %)", isDeposit ? reference : usd(request.fee)],
  ];

  const rows = details
    .map(
      ([label, value]) =>
        `<tr><td style="padding:10px 12px;border-bottom:1px solid #e8eaf1;color:#667085;font-size:13px;white-space:nowrap">${escapeHtml(label)}</td><td style="padding:10px 12px;border-bottom:1px solid #e8eaf1;color:#11172a;font-size:13px;font-weight:600;word-break:break-word">${escapeHtml(value)}</td></tr>`
    )
    .join("");

  const html = `<!doctype html><html><body style="margin:0;background:#f3f6fc;font-family:Arial,Helvetica,sans-serif;color:#11172a"><div style="max-width:620px;margin:28px auto;padding:0 16px"><div style="background:#11172a;border-radius:20px 20px 0 0;padding:24px;color:#fff"><div style="font-size:11px;font-weight:700;letter-spacing:2px;color:#a5f3fc">NOVA PAY · NOTIFICATION ADMIN</div><h1 style="font-size:22px;margin:12px 0 0">${escapeHtml(title)}</h1><p style="font-size:14px;color:#cbd5e1;margin:8px 0 0">${escapeHtml(amountLabel)}</p></div><div style="background:#fff;border:1px solid #e4e9f3;border-top:0;border-radius:0 0 20px 20px;padding:8px 14px 20px"><table role="presentation" style="width:100%;border-collapse:collapse">${rows}</table><a href="${escapeHtml(request.adminUrl)}" style="display:inline-block;margin:20px 0 4px;padding:12px 18px;border-radius:10px;background:#7047eb;color:#fff;text-decoration:none;font-weight:700;font-size:14px">Ouvrir le panneau Admin</a><p style="font-size:11px;color:#98a2b3;margin-top:18px">Demande enregistrée en attente de vérification. Aucun paiement automatique n’a été envoyé.</p></div></div></body></html>`;

  const text = [
    `NOVA PAY — ${title}`,
    `Demande #${request.id}`,
    `Membre : ${request.memberName} (${request.memberCode}) · ${request.memberEmail}`,
    `Montant : ${amountLabel}`,
    `Canal : ${request.channelName} · ${request.network}`,
    `${addressLabel} : ${address}`,
    `${isDeposit ? "TXID / référence" : "Frais (5 %)"} : ${isDeposit ? reference : usd(request.fee)}`,
    `Panneau Admin : ${request.adminUrl}`,
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => null);
      console.error(
        "Admin email notification failed:",
        response.status,
        errorBody?.message || "Resend API error"
      );
      return false;
    }
    return true;
  } catch (error) {
    console.error("Admin email notification failed:", error);
    return false;
  }
}
