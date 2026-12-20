export function countWords(text: string) {
  return text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
}

export function normAnswer(text: string) {
  return text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[.,!?;:"“”…()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function answersMatch(input: string, answers: string[]) {
  const value = normAnswer(input);
  if (!value) return false;
  return answers.some((answer) => normAnswer(answer) === value);
}
