import { CertificateFonts } from "../../components/common/CertificateFonts";
import { useCallback, useEffect, useState } from "react";
import { LoadingIndicator } from "../../components/common/LoadingIndicator";
import { certificateService } from "../../services/certificateService";
import type { CertificateResponse } from "../../types/certificate.types";
import logo from "../../assets/hnedu-logo.png";

function LaurelBranch() {
  const leaves = [20, 44, 68, 92, 116, 140, 164, 188, 212, 236];
  return (
    <svg width="110" height="300" viewBox="0 0 110 300" fill="none" aria-hidden="true">
      <path d="M55 8C55 8 30 70 30 150C30 230 55 292 55 292" stroke="#c9a227" strokeWidth="2.5" />
      {leaves.map((y, i) => (
        <ellipse
          key={y}
          cx={30 + (i % 2 === 0 ? 22 : 19)}
          cy={y}
          rx="17" ry="8.5"
          fill="#c9a227"
          transform={`rotate(${i % 2 === 0 ? -32 : -42} ${30 + 20} ${y})`}
        />
      ))}
    </svg>
  );
}

function MedalIcon() {
  return (
    <svg width="76" height="108" viewBox="0 0 76 108" aria-hidden="true">
      <path d="M20 44L8 96L38 80L68 96L56 44" fill="#142250" />
      <path d="M20 44L13 90L38 78" fill="#1b2d63" />
      <circle cx="38" cy="36" r="34" fill="#dcb24a" />
      <circle cx="38" cy="36" r="34" fill="none" stroke="#a9841a" strokeWidth="1.5" />
      <circle cx="38" cy="36" r="26" fill="none" stroke="#fffdf6" strokeWidth="1.5" strokeDasharray="3 3" />
      <circle cx="38" cy="36" r="20" fill="#c9a227" stroke="#fffdf6" strokeWidth="1.2" />
      <path d="M38 25L48 30L38 35L28 30Z" fill="#142250" />
      <path d="M28 30V36.5L38 41.5L48 36.5V30" stroke="#142250" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

export function StudentCertificatesPage() {
  const [certificates, setCertificates] = useState<CertificateResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [printingId, setPrintingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      setCertificates(await certificateService.getMyCertificates());
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    function handleAfterPrint() {
      setPrintingId(null);
    }
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  function handlePrint(id: number) {
    setPrintingId(id);
    window.setTimeout(() => window.print(), 0);
  }

  if (isLoading) {
    return (
      <div className="admin-page"><CertificateFonts />
        <h1>Chứng chỉ của tôi</h1>
        <LoadingIndicator />
      </div>
    );
  }

  return (
    <div className="admin-page"><CertificateFonts />
      <h1>Chứng chỉ của tôi</h1>

      {certificates.length === 0 ? (
        <div className="admin-card">
          <p className="admin-hint">Bạn chưa có chứng chỉ nào. Hoàn thành khoá học để nhận chứng chỉ!</p>
        </div>
      ) : (
        <div className="certificate-grid">
          {certificates.map((c) => (
            <div key={c.id} className="certificate-card-block">
              <div
                className={`certificate-card${printingId === c.id ? " certificate-card--printing" : ""}`}
              >
                <div className="certificate-corner-accent certificate-corner-accent--tl" aria-hidden="true" />
                <div className="certificate-corner-accent certificate-corner-accent--tr" aria-hidden="true" />
                <div className="certificate-corner-accent certificate-corner-accent--bl" aria-hidden="true" />
                <div className="certificate-corner-accent certificate-corner-accent--br" aria-hidden="true" />
                <div className="certificate-card-frame" aria-hidden="true" />

                <div className="certificate-laurel certificate-laurel--left">
                  <LaurelBranch />
                </div>
                <div className="certificate-laurel certificate-laurel--right">
                  <LaurelBranch />
                </div>

                <div className="certificate-card-inner">
                  <img src={logo} alt="HNEdu" className="certificate-card-logo" />

                  <p className="certificate-card-title">Certificate</p>
                  <p className="certificate-card-subtitle">of Completion</p>

                  <div className="certificate-card-ornament" aria-hidden="true">
                    <span />
                  </div>

                  <p className="certificate-card-presented">This certificate is proudly presented to</p>
                  <p className="certificate-card-student">{c.studentName}</p>

                  <p className="certificate-card-completing">for successfully completing the class:</p>
                  <p className="certificate-card-class">&ldquo;{c.className}&rdquo;</p>
                  <p className="certificate-card-course">{c.courseName}</p>

                  <div className="certificate-card-footer">
                    <div className="certificate-card-footer-col">
                      <p className="certificate-card-footer-value">{c.issuedAt.split(" ")[0]}</p>
                      <div className="certificate-card-footer-rule" aria-hidden="true" />
                      <p className="certificate-card-footer-label">Date</p>
                    </div>
                    <div className="certificate-card-medal">
                      <MedalIcon />
                    </div>
                    <div className="certificate-card-footer-col certificate-card-footer-col--sign">
                      <p className="certificate-card-signature">HNEdu</p>
                      <div className="certificate-card-footer-rule" aria-hidden="true" />
                      <p className="certificate-card-footer-label">Đại diện đơn vị đào tạo</p>
                    </div>
                  </div>

                  <p className="certificate-card-number">Số chứng chỉ: {c.certificateNumber}</p>
                </div>
              </div>

              <button
                type="button"
                className="admin-btn admin-btn--neutral certificate-card-print"
                onClick={() => handlePrint(c.id)}
              >
                In chứng chỉ
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
