import "./brand.css";

export function SaliyoLogoMark() {
  return (
    <span className="saliyo-squircle" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/saliyo-logo.png"
        alt=""
        className="saliyo-squircle-img"
      />
    </span>
  );
}

export function SaliyoTopbarLockup() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/saliyo-logo.png"
      alt="SALIYO AI — Talent Pipeline"
      className="saliyo-lockup-img"
    />
  );
}