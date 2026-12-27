package api

// httpError is an error whose message is safe to show to the visitor.
type httpError struct {
	status  int
	message string
	field   string
}

func (e *httpError) Error() string { return e.message }

func fail(status int, message string) error { return &httpError{status: status, message: message} }

// failField also names the form field the message belongs to.
func failField(status int, message, field string) error {
	return &httpError{status: status, message: message, field: field}
}
