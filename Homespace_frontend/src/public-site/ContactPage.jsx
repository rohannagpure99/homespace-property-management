import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Chatbot from "../components/chatbot/Chatbot";
import "./ContactPage.css";

function ContactPage() {
  // Store the values entered in the contact form.
  const [form, setForm] = useState({ name: "", email: "", phone: "", topic: "Buying a property", message: "" });
  const [feedback, setFeedback] = useState("");
  const sectionRef = useRef(null);

  // Reveal sections smoothly when they enter the screen.
  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    const elements = root.querySelectorAll(".contact-reveal");
    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("contact-visible"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("contact-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  // Update the form whenever a visitor types.
  const update = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setFeedback("");
  };

  // Validate the form and prepare an email. This does not send to a server.
  const handleSubmit = (event) => {
    event.preventDefault();
    // Frontend-only form: open the visitor's email app rather than falsely claiming the message was sent.
    const recipient = ""; // Add your verified HomeSpace support email address here.
    if (!recipient) {
      setFeedback("The contact form is ready. Connect it to your backend or add your support email in ContactPage.jsx to enable sending.");
      return;
    }
    const subject = encodeURIComponent(`HomeSpace enquiry: ${form.topic}`);
    const body = encodeURIComponent(`Name: ${form.name}\nEmail: ${form.email}\nPhone: ${form.phone || "Not provided"}\nTopic: ${form.topic}\n\n${form.message}`);
    window.location.href = `mailto:${recipient}?subject=${subject}&body=${body}`;
    setFeedback("Your email application should open with the message ready to send.");
  };

  return (
    <main className="contact-page" ref={sectionRef}>
      {/* Hero: introduction and property photo */}
      <section className="contact-hero">
        <div className="contact-hero-glow contact-glow-one" />
        <div className="contact-hero-glow contact-glow-two" />
        <div className="contact-shell contact-hero-grid">
          <div className="contact-hero-copy contact-reveal">
            <span className="contact-eyebrow"><span className="contact-eyebrow-dot" /> WE'RE HERE TO HELP</span>
            <h1>Let's find your <span>perfect place.</span></h1>
            <p>Have a question about a property, need guidance, or just want to say hello? 
                We're here to make your HomeSpace journey easier.</p>
            <div className="contact-hero-actions">
              <a href="#contact-form" className="contact-button contact-button-primary">
                Send a message <span aria-hidden="true">↗</span></a>
              <Link to="/properties" className="contact-button contact-button-outline">Browse properties</Link>
            </div>
            <div className="contact-trust"><span className="contact-trust-icon">✓
                </span> Helpful support for every step of your property search</div>
          </div>
          <div className="contact-hero-visual contact-reveal">
            <img src="https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85"
             alt="Bright contemporary home interior" />
            <div className="contact-photo-overlay"><span className="contact-photo-symbol">⌂</span>
            <div><strong>Your next chapter starts here</strong><small>HomeSpace · Find your place</small></div></div>
            <div className="contact-floating-note"><span>✦</span> Here to help you move forward</div>
          </div>
        </div>
      </section>

      {/* Contact options: enquiry, property guidance, chatbot */}
      <section className="contact-support-section contact-shell">
        <div className="contact-section-intro contact-reveal"><span className="contact-kicker">
            GET IN TOUCH</span><h2>How can we help you?</h2><p>Choose the easiest way to connect with HomeSpace.</p></div>
        <div className="contact-method-grid">
          <article className="contact-method-card contact-reveal"><span className="contact-method-icon">✉</span>
          <h3>General enquiries</h3><p>Questions, feedback, or suggestions? We'd love to hear from you.
            </p><a href="#contact-form">Send an enquiry <span>↗</span></a></article>
          <article className="contact-method-card contact-reveal"><span className="contact-method-icon">⌂</span>
          <h3>Property guidance</h3><p>Explore properties and find options that suit your needs.</p>
          <Link to="/property-search">Find properties <span>↗</span></Link></article>
          <article className="contact-method-card contact-reveal"><span className="contact-method-icon">✧</span>
          <h3>Chat assistance</h3><p>Need a quick answer? Use the floating HomeSpace chatbot.</p>
          <span className="contact-method-hint">Look for the chat icon below</span></article>
        </div>
      </section>

      {/* Contact form: visitor details and message */}
      <section className="contact-form-section" id="contact-form">
        <div className="contact-shell contact-form-grid">
        <div className="contact-form-intro contact-reveal">
            <span className="contact-kicker">DROP US A MESSAGE</span>
            <h2>Tell us what you're <span>looking for.</span></h2>
            <p>Whether you're buying, renting, selling, or exploring, share a few details and 
                we'll help you find the right next step.</p>
            <div className="contact-side-photo">
                <img src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1000&q=85" 
                alt="Modern house surrounded by landscaping" loading="lazy" />
                <div>Great spaces. Better beginnings.</div>
            </div>
        </div>
          <div className="contact-form-card contact-reveal">
            <div className="contact-form-card-header"><span className="contact-form-mark">✉</span>
            <div><h3>Send us a message</h3><p>Fill in the form below to get started.</p></div></div>
            <form onSubmit={handleSubmit}>
              <div className="contact-field-row">
                <label>Full name <span>*</span><input name="name" value={form.name} onChange={update} 
                placeholder="Your full name" required autoComplete="name" /></label>
                <label>Email address <span>*</span><input name="email" type="email" 
                value={form.email} onChange={update} placeholder="you@example.com" required autoComplete="email" /></label>
              </div>
              <div className="contact-field-row">
                <label>Phone number<input name="phone" type="tel" value={form.phone} onChange={update}
                 placeholder="Your phone number" autoComplete="tel" /></label>
                <label>I'm interested in<select name="topic" value={form.topic} onChange={update}>
                    
                    <option>Buying a property</option><option>Renting a property</option><option>Selling a property</option>
                    <option>Listing a property</option><option>General enquiry</option></select></label>
              </div>
              <label>Message <span>*</span><textarea name="message" value={form.message} onChange={update} 
              placeholder="Tell us how we can help..." rows="5" required /></label>
              <button type="submit" className="contact-button contact-button-primary contact-submit">
                Send message <span aria-hidden="true">↗</span></button>
              {feedback && <p className="contact-feedback" role="status">{feedback}</p>}
              <p className="contact-form-footnote">Your details are used only to respond to your enquiry.</p>
            </form>
          </div>
        </div>
      </section>

      {/* Final call to action */}
      <section className="contact-bottom-section contact-shell contact-reveal"><div><span>READY TO EXPLORE?
        </span><h2>Discover a place to call your own.</h2><p>Explore homes, rentals, and opportunities on HomeSpace.</p></div>
        <Link to="/properties" className="contact-button contact-button-white">Explore properties <span aria-hidden="true">→</span>
        </Link></section>
      {/* Existing HomeSpace chatbot */}
      <Chatbot />
    </main>
  );
}

export default ContactPage;
