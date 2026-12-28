export default function Notice({ children }) {
  return (
    <p role="alert" className="rounded-xl bg-sos-subtle px-lg py-md text-body text-sos">
      {children}
    </p>
  );
}
