export default function Notice({ children }) {
  return (
    <p role="alert" className="rounded-xl border border-[#d9a08f] bg-[#fdf1ed] px-4 py-3 text-[#7a2614]">
      {children}
    </p>
  );
}
