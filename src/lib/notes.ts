import { getCollection } from "astro:content";
import { DEFAULT_LOCALE, localePath, type Locale } from "@/i18n";
import type { NoteEntry } from "./note-tree";

export interface NotePageProps {
  note: NoteEntry;
}

export function getNoteLocale(note: NoteEntry): Locale {
  return note.id.startsWith("en/") ? "en" : DEFAULT_LOCALE;
}

export function getNoteSlug(note: NoteEntry): string {
  return getNoteLocale(note) === "en" ? note.id.slice(3) : note.id;
}

export async function getLocalizedNotes(lang: Locale): Promise<NoteEntry[]> {
  const notes = await getCollection("notes", (note) => note.data.publish !== false);
  return notes.filter((note) => getNoteLocale(note) === lang);
}

export async function getNoteStaticPaths(lang: Locale) {
  const notes = await getLocalizedNotes(lang);
  return notes.map((note) => ({
    params: { id: getNoteSlug(note) },
    props: { note },
  }));
}

export async function getNoteAlternates(note: NoteEntry): Promise<{ zh: string; en: string }> {
  const slug = getNoteSlug(note);
  const all = await getCollection("notes", (entry) => entry.data.publish !== false);
  const hasEn = all.some((entry) => getNoteLocale(entry) === "en" && getNoteSlug(entry) === slug);
  return {
    zh: localePath("zh-CN", `/notes/${slug}`),
    en: hasEn ? localePath("en", `/notes/${slug}`) : localePath("en", "/notes"),
  };
}
