// Pressing Enter in a field "clicks" the form's first submit button. In a form
// whose first one is a delete button, that would delete the row, so put this at
// the top of the form: Enter then saves instead.
export function DefaultSubmit() {
  return <button type="submit" tabIndex={-1} aria-hidden="true" className="hidden" />;
}
