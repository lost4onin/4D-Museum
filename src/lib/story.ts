/** Splits a story into paragraphs of about two sentences, so a long block reads in steps. */
export function splitStory(story: string): string[] {
  const sentences = story.trim().split(/(?<=[.!?]) /);
  if (sentences.length <= 3) return [story.trim()];
  const cut = Math.ceil(sentences.length / 2);
  return [sentences.slice(0, cut).join(' '), sentences.slice(cut).join(' ')];
}
