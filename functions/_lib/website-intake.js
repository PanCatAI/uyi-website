// Called after the form-specific validator; the honeypot and browser extras
// never enter the durable intake record.
export function signupInput(payload) {
  const common = { kind: payload.kind ?? 'interest', email: payload.email,
    requestId: payload.requestId.toLowerCase(), language: payload.language };
  if (common.kind === 'interest') return common;
  return { ...common, macConfirmed: payload.macConfirmed, macEnvironment: payload.macEnvironment,
    creativeExperience: payload.creativeExperience, experienceDirection: payload.experienceDirection,
    intent: payload.intent, xAccount: payload.xAccount, source: payload.source };
}

export async function storeIntake(env, input, signal) {
  const origin = new URL(env.UYI_API_ORIGIN);
  if (origin.protocol !== 'https:' || origin.href !== origin.origin + '/' || !env.UYI_WEBSITE_INTAKE_TOKEN) {
    throw new Error('intake_configuration');
  }
  const response = await fetch(new URL('/v1/website/signups/intake', origin), {
    method: 'POST', redirect: 'manual', signal,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.UYI_WEBSITE_INTAKE_TOKEN },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const error = new Error('intake_failed');
    error.status = response.status;
    if (response.status === 409) error.publicStatus = 409;
    throw error;
  }
  const receipt = await response.json();
  if (receipt?.requestId !== input.requestId) throw new Error('intake_receipt_mismatch');
}
