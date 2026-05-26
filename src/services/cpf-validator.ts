export function sanitizeCpf(input: string): string {
  return input.replace(/\D/g, "");
}

function calcDigit(digits: string, factor: number): number {
  let sum = 0;
  for (const d of digits) {
    sum += Number(d) * factor;
    factor--;
  }
  const rest = (sum * 10) % 11;
  return rest === 10 ? 0 : rest;
}

export function isValidCpf(input: string | null | undefined): boolean {
  if (!input) return false;
  const cpf = sanitizeCpf(input);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  const d1 = calcDigit(cpf.substring(0, 9), 10);
  if (d1 !== Number(cpf[9])) return false;
  const d2 = calcDigit(cpf.substring(0, 10), 11);
  return d2 === Number(cpf[10]);
}
