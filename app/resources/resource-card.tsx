"use client";

import { useState } from "react";
import type { PracticeNote, Resource } from "../lib/types";

const secondaryButtonClasses =
  "rounded-full border border-zinc-300 px-4 py-1.5 text-xs font-medium transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900";

const dangerButtonClasses =
  "rounded-full border border-red-300 px-4 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40";

const noteInputClasses =
  "w-full flex-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:focus:border-zinc-50";

type Props = {
  resource: Resource;
  onEdit?: (resource: Resource) => void;
  onDelete?: (resource: Resource) => void;
  onAddNote?: (resource: Resource, content: string) => Promise<boolean>;
  onUpdateNote?: (
    resource: Resource,
    note: PracticeNote,
    content: string
  ) => Promise<boolean>;
  onDeleteNote?: (resource: Resource, note: PracticeNote) => void;
};

export default function ResourceCard({
  resource,
  onEdit,
  onDelete,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}: Props) {
  const [noteDraft, setNoteDraft] = useState("");
  const [notePending, setNotePending] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  async function submitNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onAddNote || noteDraft.trim().length === 0 || notePending) {
      return;
    }
    setNotePending(true);
    const ok = await onAddNote(resource, noteDraft);
    setNotePending(false);
    if (ok) {
      setNoteDraft("");
    }
  }

  function startNoteEdit(note: PracticeNote) {
    setEditingNoteId(note.id);
    setEditDraft(note.content);
  }

  async function saveNoteEdit(note: PracticeNote) {
    if (!onUpdateNote || editDraft.trim().length === 0) {
      return;
    }
    const ok = await onUpdateNote(resource, note, editDraft);
    if (ok) {
      setEditingNoteId(null);
      setEditDraft("");
    }
  }

  return (
    <article className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-semibold">{resource.title}</h2>
        <span className="shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium dark:bg-zinc-900">
          {resource.topic}
        </span>
      </div>
      <a
        href={resource.url}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-sm font-medium text-blue-600 underline underline-offset-2 dark:text-blue-400"
      >
        {resource.url}
      </a>
      {resource.notes.length > 0 && (
        <ul className="space-y-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          {resource.notes.map((note) => (
            <li key={note.id} className="flex flex-col gap-1">
              {editingNoteId === note.id ? (
                <span className="flex items-center gap-2">
                  <input
                    type="text"
                    value={editDraft}
                    onChange={(event) => setEditDraft(event.target.value)}
                    className={noteInputClasses}
                  />
                  <button
                    type="button"
                    onClick={() => saveNoteEdit(note)}
                    className="text-xs font-medium hover:underline"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNoteId(null);
                      setEditDraft("");
                    }}
                    className="text-xs hover:underline"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <span className="flex items-start justify-between gap-2">
                  <span className="flex-1">{note.content}</span>
                  <span className="flex shrink-0 gap-2">
                    {onUpdateNote && (
                      <button
                        type="button"
                        onClick={() => startNoteEdit(note)}
                        className="text-xs hover:underline"
                      >
                        Edit
                      </button>
                    )}
                    {onDeleteNote && (
                      <button
                        type="button"
                        onClick={() => onDeleteNote(resource, note)}
                        className="text-xs text-red-700 hover:underline dark:text-red-400"
                      >
                        Delete
                      </button>
                    )}
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {onAddNote && (
        <form onSubmit={submitNote} className="mt-1 flex items-center gap-2">
          <input
            type="text"
            value={noteDraft}
            onChange={(event) => setNoteDraft(event.target.value)}
            placeholder="Add a practice note..."
            className={noteInputClasses}
          />
          <button
            type="submit"
            disabled={notePending}
            className={secondaryButtonClasses}
          >
            {notePending ? "..." : "Add note"}
          </button>
        </form>
      )}
      {(onEdit || onDelete) && (
        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(resource)}
              className={secondaryButtonClasses}
            >
              Edit
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(resource)}
              className={dangerButtonClasses}
            >
              Delete
            </button>
          )}
        </div>
      )}
    </article>
  );
}
