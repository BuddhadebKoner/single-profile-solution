interface FormErrorProps {
  message: string | null;
}

export function FormError({ message }: FormErrorProps) {
  if (!message) return null;
  return <div className="alert alert-error" role="alert">{message}</div>;
}
