const STYLES = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "border border-line bg-white text-ink hover:border-brand",
};

export default function Button({ variant = "primary", className = "", ...props }) {
  return (
    <button
      type="button"
      className={`min-h-14 cursor-pointer rounded-xl px-5 text-lg font-semibold disabled:cursor-default disabled:opacity-60 ${STYLES[variant]} ${className}`}
      {...props}
    />
  );
}
