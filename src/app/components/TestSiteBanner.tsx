// Shown on every page of the test site so nobody mistakes it for the live site.
export default function TestSiteBanner() {
  return (
    <div
      role="note"
      className="relative z-[60] w-full bg-amber-400 px-4 py-1.5 text-center text-xs font-semibold text-amber-950"
    >
      TEST SITE – not the real InsurBe. Bookings and payments here use test
      systems; please don&apos;t enter real personal data.{" "}
      <a href="https://insurbe.com" className="underline underline-offset-2">
        Go to insurbe.com
      </a>
    </div>
  );
}
