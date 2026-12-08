import { Input, Textarea } from "@/components/ui/input";
import {
  NOTES_INPUT_MAX_LENGTH,
  TITLE_INPUT_MAX_LENGTH,
  type FieldErrors,
  type TaskFormValues,
} from "./task-input";

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-destructive text-sm">
      {message}
    </p>
  );
}

/**
 * The title and notes inputs, shared by the create and edit forms. `idSuffix` keeps ids unique
 * when several forms are on the page (the ids are `title<suffix>` and `notes<suffix>`).
 */
export function TaskFields({
  idSuffix,
  titleLabel,
  notesLabel,
  values,
  fieldErrors,
}: {
  idSuffix: string;
  titleLabel: string;
  notesLabel: string;
  values: TaskFormValues;
  fieldErrors: FieldErrors;
}) {
  const titleId = `title${idSuffix}`;
  const notesId = `notes${idSuffix}`;
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={titleId} className="text-sm font-medium">
          {titleLabel}
        </label>
        <Input
          id={titleId}
          name="title"
          defaultValue={values.title}
          autoComplete="off"
          aria-invalid={fieldErrors.title ? true : undefined}
          aria-describedby={fieldErrors.title ? `${titleId}-error` : undefined}
          maxLength={TITLE_INPUT_MAX_LENGTH}
        />
        <FieldError id={`${titleId}-error`} message={fieldErrors.title} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={notesId} className="text-sm font-medium">
          {notesLabel}
        </label>
        <Textarea
          id={notesId}
          name="notes"
          defaultValue={values.notes}
          aria-invalid={fieldErrors.notes ? true : undefined}
          aria-describedby={fieldErrors.notes ? `${notesId}-error` : undefined}
          maxLength={NOTES_INPUT_MAX_LENGTH}
        />
        <FieldError id={`${notesId}-error`} message={fieldErrors.notes} />
      </div>
    </>
  );
}
