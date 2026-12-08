import { useState } from "react";
import { Link } from "react-router-dom";
import "./PrivacyPolicyPage.css";

// Update the business name, contact email, and policy date before publishing.
const POLICY_DATE = "";
const PRIVACY_CONTACT = "[your privacy contact email]";

const SECTIONS = [
  { id: "overview", title: "Overview" },
  { id: "information", title: "Information we collect" },
  { id: "use", title: "How we use information" },
  { id: "sharing", title: "When information is shared" },
  { id: "cookies", title: "Cookies and analytics" },
  { id: "chatbot", title: "Chatbot and enquiries" },
  { id: "security", title: "Security and retention" },
  { id: "rights", title: "Your choices and rights" },
  { id: "updates", title: "Policy updates and contact" },
];

export default function PrivacyPolicyPage() {
  const [active, setActive] = useState("overview");

  return (
    <div className="privacy-page">
      <header className="privacy-hero">
        <div className="privacy-container privacy-hero-inner">
          <span className="privacy-kicker">HOMESPACE · YOUR PRIVACY MATTERS</span>
          <h1>Privacy Policy</h1>
          <p>Learn what information HomeSpace may collect, how it may be used, and the choices available to you.</p>
          <div className="privacy-meta"><span>Last updated: {POLICY_DATE}</span><span>Estimated reading time: 5 minutes</span></div>
        </div>
      </header>

      <div className="privacy-container privacy-layout">
        <aside className="privacy-sidebar" aria-label="Privacy policy sections">
          <div className="privacy-sidebar-card">
            <p className="privacy-sidebar-heading">ON THIS PAGE</p>
            <nav>
              {SECTIONS.map((section) => (
                <a
                  key={section.id}
                  className={active === section.id ? "privacy-nav-link is-active" : "privacy-nav-link"}
                  href={`#${section.id}`}
                  onClick={() => setActive(section.id)}
                >
                  {section.title}
                </a>
              ))}
            </nav>
          </div>
        </aside>

        <main className="privacy-content">
          <div className="privacy-intro">
            <span className="privacy-intro-icon" aria-hidden="true">♢</span>
            <div>
              <h2>Clear information. Better choices.</h2>
              <p>This policy is a draft for the HomeSpace property platform. Review it against the data your website actually collects and the services you use before publishing.</p>
            </div>
          </div>

          <section className="privacy-section" id="overview">
            <span className="privacy-section-number">01 / INTRODUCTION</span>
            <h2>Overview</h2>
            <p>HomeSpace is a platform for discovering properties and submitting property-related enquiries. This Privacy Policy explains how personal information may be handled when you browse listings, create an account, contact the team, or use website features.</p>
            <p>In this policy, “HomeSpace,” “we,” and “our” refer to the organization operating this website. <strong>Insert the correct legal entity name and address before publication.</strong></p>
          </section>

          <section className="privacy-section" id="information">
            <span className="privacy-section-number">02 / DATA COLLECTION</span>
            <h2>Information we collect</h2>
            <ul>
              <li><strong>Contact details:</strong> name, email address, phone number, and messages you submit through contact or enquiry forms.</li>
              <li><strong>Account details:</strong> registration and profile information, where account features are available.</li>
              <li><strong>Property information:</strong> listing details, images, location information, and details provided by owners or authorized representatives.</li>
              <li><strong>Technical information:</strong> device, browser, IP address, and usage data where collected through hosting, security, or analytics tools.</li>
              <li><strong>Communication details:</strong> customer support requests and chatbot messages when those features are used.</li>
            </ul>
            <p>Only include the categories above if they accurately describe your deployed website and integrations.</p>
          </section>

          <section className="privacy-section" id="use">
            <span className="privacy-section-number">03 / PURPOSE</span>
            <h2>How we use information</h2>
            <p>Depending on the features you use, information may be processed to operate the website, display listings, respond to enquiries, facilitate communication about properties, maintain account security, troubleshoot problems, prevent misuse, and improve the experience.</p>
            <p>We should only use personal information for appropriate, disclosed purposes and in accordance with applicable law.</p>
          </section>

          <section className="privacy-section" id="sharing">
            <span className="privacy-section-number">04 / DISCLOSURE</span>
            <h2>When information is shared</h2>
            <p>Information may need to be shared with service providers that support website hosting, databases, communication tools, or chatbot functionality, and with property owners or representatives where necessary to respond to a property enquiry.</p>
            <p>Information may also be disclosed when required by applicable law. <strong>Confirm which third-party services receive personal data and whether any data is transferred outside India.</strong></p>
          </section>

          <section className="privacy-section" id="cookies">
            <span className="privacy-section-number">05 / WEBSITE TECHNOLOGY</span>
            <h2>Cookies and analytics</h2>
            <p>The website may use cookies or similar browser storage to support sign-in, preferences, performance, and security. Analytics or advertising cookies should only be described here if they are actually enabled.</p>
            <p>You can usually manage cookies through your browser settings. Some essential features may not work correctly if necessary storage is disabled.</p>
          </section>

          <section className="privacy-section" id="chatbot">
            <span className="privacy-section-number">06 / AI FEATURES</span>
            <h2>Chatbot and property enquiries</h2>
            <p>When you use the HomeSpace chatbot, your message may be sent to the website backend and an external AI service to generate a response. Avoid sharing passwords, payment credentials, government identification numbers, or other sensitive information in chat messages.</p>
            <p>Before publishing, identify the actual AI provider, whether chat messages are stored, and the applicable retention and processing practices.</p>
          </section>

          <section className="privacy-section" id="security">
            <span className="privacy-section-number">07 / PROTECTION</span>
            <h2>Security and retention</h2>
            <p>We aim to use reasonable technical and organizational safeguards appropriate to the information processed. No internet service can guarantee absolute security.</p>
            <p>Personal information should be retained only as long as needed for the purposes described, legal obligations, or legitimate operational requirements. <strong>Specify actual retention periods or criteria after reviewing your system.</strong></p>
          </section>

          <section className="privacy-section" id="rights">
            <span className="privacy-section-number">08 / YOUR CONTROL</span>
            <h2>Your choices and rights</h2>
            <p>Subject to applicable law, you may have rights to request access to information about you, correction, updating, erasure, withdrawal of consent where relevant, and grievance redressal.</p>
            <p>To make a privacy-related request, contact us using the details below. We may need to verify your identity before acting on certain requests.</p>
          </section>

          <section className="privacy-section" id="updates">
            <span className="privacy-section-number">09 / GET IN TOUCH</span>
            <h2>Policy updates and contact</h2>
            <p>We may update this policy as our services, practices, or legal requirements change. The latest version should display its effective or last-updated date.</p>
            <div className="privacy-contact-box">
              <div><strong>Questions about privacy?</strong><p>Contact the HomeSpace team for assistance or to submit a privacy request.</p><p className="privacy-contact-placeholder">Privacy email: {PRIVACY_CONTACT}</p></div>
              <Link to="/contact" className="privacy-contact-button">Contact us <span aria-hidden="true">→</span></Link>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
