import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./TermsPage.css";

// Keep the headings and navigation together so the sidebar stays in sync.
const sections = [
  { id: "acceptance", title: "Accepting these terms" },
  { id: "services", title: "What HomeSpace provides" },
  { id: "accounts", title: "Accounts and security" },
  { id: "listings", title: "Property listings" },
  { id: "enquiries", title: "Enquiries and site visits" },
  { id: "conduct", title: "Acceptable use" },
  { id: "content", title: "Content and ownership" },
  { id: "third-parties", title: "External services" },
  { id: "disclaimers", title: "Disclaimers and liability" },
  { id: "changes", title: "Changes to these terms" },
  { id: "contact", title: "Contact us" },
];

export default function TermsPage() {
  const [activeSection, setActiveSection] = useState("acceptance");

  // Highlight the section currently visible as visitors scroll.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-15% 0px -65% 0px", threshold: [0, 0.1, 0.3] }
    );

    sections.forEach(({ id }) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, []);

  return (
    <div className="terms-page">
      <header className="terms-hero">
        <div className="terms-container terms-hero-inner">
          <span className="terms-kicker">HOMESPACE · LEGAL INFORMATION</span>
          <h1>Terms &amp; Conditions</h1>
          <p>
            Clear guidelines for exploring property listings, making enquiries,
            and using HomeSpace responsibly.
          </p>
          <div className="terms-hero-meta">
            <span>For visitors, property owners, and registered users</span>
            <span>Draft for review before publication</span>
          </div>
        </div>
      </header>

      <div className="terms-container terms-layout">
        <aside className="terms-sidebar" aria-label="Terms navigation">
          <div className="terms-sidebar-card">
            <p className="terms-sidebar-title">ON THIS PAGE</p>
            <nav>
              {sections.map(({ id, title }, index) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className={`terms-nav-link ${activeSection === id ? "is-active" : ""}`}
                  aria-current={activeSection === id ? "location" : undefined}
                  onClick={() => setActiveSection(id)}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  {title}
                </a>
              ))}
            </nav>
          </div>
        </aside>

        <main className="terms-content">
          <div className="terms-notice">
            <div className="terms-notice-icon" aria-hidden="true">✦</div>
            <div>
              <h2>Before you get started</h2>
              <p>
                Please read these terms alongside our <Link to="/privacy-policy">Privacy Policy</Link>.
                Property details and availability may change, so verify important information
                independently before making financial or legal commitments.
              </p>
            </div>
          </div>

          <section className="terms-section" id="acceptance">
            <span className="terms-section-number">01 / INTRODUCTION</span>
            <h2>Accepting these terms</h2>
            <p>
              These Terms &amp; Conditions describe the rules for accessing and using the
              HomeSpace website and its property-related features. By using HomeSpace,
              you agree to follow the terms that apply to your use of the platform.
            </p>
            <p>
              If you do not agree, please stop using the affected services. If you use
              HomeSpace on behalf of a business or another person, make sure you are
              authorized to act for them.
            </p>
          </section>

          <section className="terms-section" id="services">
            <span className="terms-section-number">02 / OUR PLATFORM</span>
            <h2>What HomeSpace provides</h2>
            <p>
              HomeSpace helps visitors discover property listings, compare available
              information, submit enquiries, and explore options for buying or renting.
              Some features may also help property owners manage listing information.
            </p>
            <p>
              HomeSpace is an information and enquiry platform. A listing or enquiry
              does not, by itself, create a purchase agreement, rental agreement,
              brokerage relationship, or guarantee of a transaction.
            </p>
          </section>

          <section className="terms-section" id="accounts">
            <span className="terms-section-number">03 / YOUR ACCOUNT</span>
            <h2>Accounts and security</h2>
            <ul>
              <li>Provide accurate information when registering or submitting forms.</li>
              <li>Keep your login credentials private and use a strong password.</li>
              <li>Notify the platform team if you suspect unauthorized account activity.</li>
              <li>Do not access another person's account without permission.</li>
            </ul>
            <p>
              Account access may be restricted when necessary to investigate misuse,
              protect users, or comply with applicable requirements.
            </p>
          </section>

          <section className="terms-section" id="listings">
            <span className="terms-section-number">04 / PROPERTY INFORMATION</span>
            <h2>Property listings and accuracy</h2>
            <p>
              Listings may include descriptions, photographs, prices, locations,
              amenities, availability, and information submitted by property owners
              or other contributors. This information may be incomplete or change
              without notice.
            </p>
            <ul>
              <li>Confirm ownership, location, legal approvals, and relevant documents.</li>
              <li>Verify prices, taxes, fees, amenities, and availability directly.</li>
              <li>Arrange independent legal, financial, or technical advice where appropriate.</li>
              <li>Do not rely on illustrative photographs as proof of a property's condition.</li>
            </ul>
          </section>

          <section className="terms-section" id="enquiries">
            <span className="terms-section-number">05 / COMMUNICATION</span>
            <h2>Enquiries and site visits</h2>
            <p>
              When you send an enquiry or request a site visit, the information you
              provide may be used to respond to your request and coordinate next steps,
              as explained in our Privacy Policy.
            </p>
            <p>
              A requested visit is not confirmed until the relevant parties agree.
              Please verify the meeting location, contact details, and property
              availability before travelling or making a payment.
            </p>
          </section>

          <section className="terms-section" id="conduct">
            <span className="terms-section-number">06 / FAIR USE</span>
            <h2>Acceptable use</h2>
            <p>When using HomeSpace, please do not:</p>
            <ul>
              <li>Post false, misleading, fraudulent, or unauthorized listings.</li>
              <li>Impersonate others or misrepresent your connection to a property.</li>
              <li>Attempt to bypass security, disrupt services, or access private data.</li>
              <li>Use automated scraping or bulk collection without authorization.</li>
              <li>Send spam, harassment, or unlawful content through enquiries or chat.</li>
            </ul>
          </section>

          <section className="terms-section" id="content">
            <span className="terms-section-number">07 / CONTENT</span>
            <h2>Content and ownership</h2>
            <p>
              Website design, text, logos, software, and other platform materials may
              be protected by intellectual property rights. You may use them only as
              permitted by applicable law or with the appropriate authorization.
            </p>
            <p>
              If you submit listing content, ensure you have permission to share it
              and that it does not infringe someone else's rights. Do not upload
              confidential information unless it is needed for the relevant feature.
            </p>
          </section>

          <section className="terms-section" id="third-parties">
            <span className="terms-section-number">08 / EXTERNAL TOOLS</span>
            <h2>External services and automated assistance</h2>
            <p>
              Some HomeSpace features may rely on third-party technology, including
              hosting, maps, or automated chat tools. External websites and services
              may have their own terms and privacy practices.
            </p>
            <p>
              Automated responses are provided for convenience and can be inaccurate
              or incomplete. Confirm important property and transaction information
              with a qualified person or the relevant property representative.
            </p>
          </section>

          <section className="terms-section" id="disclaimers">
            <span className="terms-section-number">09 / IMPORTANT LIMITATIONS</span>
            <h2>Disclaimers and liability</h2>
            <p>
              HomeSpace aims to provide useful and accessible information, but does
              not guarantee that every listing, price, photograph, response, or service
              will always be accurate, complete, available, or uninterrupted.
            </p>
            <p>
              To the extent permitted by applicable law, responsibility for decisions
              based on property information remains with the parties involved. Nothing
              in these terms excludes rights or protections that cannot legally be
              excluded, including applicable consumer rights.
            </p>
          </section>

          <section className="terms-section" id="changes">
            <span className="terms-section-number">10 / UPDATES</span>
            <h2>Changes to these terms</h2>
            <p>
              These terms may be updated as HomeSpace features or legal requirements
              change. The published version should display its effective date. Where
              required, users will be informed about material changes before they
              take effect.
            </p>
          </section>

          <section className="terms-section" id="contact">
            <span className="terms-section-number">11 / GET IN TOUCH</span>
            <h2>Contact us</h2>
            <p>
              Have a question about these terms, a property listing, or your account?
              Reach out through our contact page.
            </p>
            <div className="terms-contact-box">
              <div>
                <strong>We're here to help.</strong>
                <p>Send us your question and include relevant details.</p>
              </div>
              <Link to="/contact" className="terms-contact-button">
                Contact HomeSpace <span aria-hidden="true">→</span>
              </Link>
            </div>
          </section>

          <p className="terms-review-note">
            Publishing checklist: confirm the operating legal entity, contact details,
            effective date, dispute process, governing law, fees (if any), and the
            actual features and data practices of HomeSpace with a legal professional.
          </p>
        </main>
      </div>
    </div>
  );
}
