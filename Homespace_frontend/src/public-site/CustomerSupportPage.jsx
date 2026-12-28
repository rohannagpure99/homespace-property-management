import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Chatbot from "../components/chatbot/Chatbot";
import "./CustomerSupportPage.css";

// Questions customers commonly ask about HomeSpace.
const faqs = [
  {
    question: "How can I search for properties?",
    answer: "Open Property Search, choose your preferred location and property type, and explore the available listings.",
    category: "Searching",
  },
  {
    question: "How can I contact a property owner?",
    answer: "Open a property listing and check its contact details or enquiry options. If you need help, send us a message from the Contact page.",
    category: "Enquiries",
  },
  {
    question: "How can I report an incorrect listing?",
    answer: "Visit the Contact page and share the property link along with the incorrect information. Our team can review your report.",
    category: "Listings",
  },
  {
    question: "Can I find rental and sale properties?",
    answer: "Yes. Use HomeSpace to explore properties listed for buying or renting, depending on availability.",
    category: "Searching",
  },
  {
    question: "What if I need help using HomeSpace?",
    answer: "You can ask our chatbot for quick guidance or contact our support team with your question.",
    category: "Support",
  },
];

function CustomerSupportPage() {
  // Store the FAQ search text and the currently expanded question.
  const [search, setSearch] = useState("");
  const [openQuestion, setOpenQuestion] = useState(0);

  // Only show questions that match the customer's search.
  const visibleFaqs = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return faqs
      .map((faq, index) => ({ ...faq, index }))
      .filter((faq) =>
        `${faq.question} ${faq.answer} ${faq.category}`
          .toLowerCase()
          .includes(keyword)
      );
  }, [search]);

  return (
    <main className="support-page">
      {/* Welcome section */}
      <section className="support-hero">
        <div className="support-container support-hero-layout">
          <div className="support-hero-text">
            <span className="support-tag">HOMESPACE HELP CENTER</span>
            <h1>
              How can we <span>help you?</span>
            </h1>
            <p>
              Find answers, explore helpful guides, or get in touch with us.
              We're here to make your property journey easier.
            </p>
            <a className="support-primary-button" href="#support-faq">
              Browse FAQs <span aria-hidden="true">↓</span>
            </a>
          </div>

          <div className="support-hero-visual">
            <img
              src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1100&q=85"
              alt="Welcoming modern home exterior"
            />
            <div className="support-image-note">
              <span aria-hidden="true">💬</span>
              <div>
                <strong>We're here to help</strong>
                <small>Answers and guidance in one place</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Simple ways to get help */}
      <section className="support-help-section">
        <div className="support-container">
          <div className="support-section-heading">
            <span className="support-tag">GET SUPPORT</span>
            <h2>Choose how you'd like to get help</h2>
            <p>Start with a quick answer or send us your question.</p>
          </div>

          <div className="support-help-grid">
            <article className="support-help-card">
              <div className="support-card-icon" aria-hidden="true">🔎</div>
              <h3>Find a property</h3>
              <p>Explore listings and find a home that suits your needs.</p>
              <Link to="/property-search">Search properties <span aria-hidden="true">→</span></Link>
            </article>

            <article className="support-help-card">
              <div className="support-card-icon" aria-hidden="true">✉️</div>
              <h3>Contact our team</h3>
              <p>Have a specific question? Send us a message.</p>
              <Link to="/contact">Contact us <span aria-hidden="true">→</span></Link>
            </article>

            <article className="support-help-card">
              <div className="support-card-icon" aria-hidden="true">🤖</div>
              <h3>Ask the chatbot</h3>
              <p>Use the chat button on this page for quick guidance.</p>
              <a href="#support-faq">See common questions <span aria-hidden="true">→</span></a>
            </article>
          </div>
        </div>
      </section>

      {/* Searchable FAQ accordion */}
      <section className="support-faq-section" id="support-faq">
        <div className="support-container support-faq-layout">
          <div className="support-faq-intro">
            <span className="support-tag">QUICK ANSWERS</span>
            <h2>Frequently asked questions</h2>
            <p>Click a question to read the answer, or search for a topic.</p>
            <label className="support-search-label" htmlFor="support-faq-search">
              Search help topics
            </label>
            <input
              id="support-faq-search"
              className="support-search-input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Try 'owner', 'rent', or 'listing'"
            />
          </div>

          <div className="support-faq-list">
            {visibleFaqs.length > 0 ? (
              visibleFaqs.map((faq) => {
                const isOpen = openQuestion === faq.index;
                return (
                  <article className={`support-faq-item ${isOpen ? "is-open" : ""}`} key={faq.question}>
                    <h3>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`support-answer-${faq.index}`}
                        onClick={() => setOpenQuestion(isOpen ? null : faq.index)}
                      >
                        <span>{faq.question}</span>
                        <span className="support-faq-symbol" aria-hidden="true">{isOpen ? "−" : "+"}</span>
                      </button>
                    </h3>
                    {isOpen && (
                      <div id={`support-answer-${faq.index}`} className="support-faq-answer">
                        <p>{faq.answer}</p>
                      </div>
                    )}
                  </article>
                );
              })
            ) : (
              <div className="support-no-results">
                <h3>No matching questions found</h3>
                <p>Try a different keyword or contact our support team.</p>
                <Link to="/contact">Contact support</Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Contact call-to-action */}
      <section className="support-container support-contact-banner">
        <div>
          <span>NEED MORE HELP?</span>
          <h2>Still have a question?</h2>
          <p>Tell us what you need and we'll help you find the right next step.</p>
          <p className="support-email">Email: <a href="mailto:support@homespace.com">support@homespace.com</a></p>
        </div>
        <Link to="/contact" className="support-banner-button">Send a message →</Link>
      </section>

      {/* Reuse the existing HomeSpace chatbot. Remove this if App.jsx already renders it globally. */}
      <Chatbot />
    </main>
  );
}

export default CustomerSupportPage;
