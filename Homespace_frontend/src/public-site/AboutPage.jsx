import { useEffect } from "react";
import { Link } from "react-router-dom";
import "./AboutPage.css";

const HERO_IMAGE = "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1400&q=85";
const STORY_IMAGE = "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85";

const pillars = [
  { icon: "⌂", number: "01", title: "Our Mission", description: "Make property discovery simpler, clearer, and more accessible, so every decision feels like the right one." },
  { icon: "✧", number: "02", title: "Our Vision", description: "Build a trusted space where people, properties, and possibilities come together." },
  { icon: "♡", number: "03", title: "Our Values", description: "Put transparency, reliability, thoughtful innovation, and people first in everything we do." },
];

const benefits = [
  "Explore residential and commercial properties",
  "Discover buying, renting, and investment options",
  "Search by location and property type",
  "Connect with owners and property representatives",
];

export default function AboutPage() {
  useEffect(() => {
    const elements = document.querySelectorAll(".about-page .about-reveal");
    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("about-visible"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("about-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return (
    <main className="about-page">
      <section className="about-hero">
        <div className="about-hero-content about-reveal">
          <span className="about-eyebrow"><span className="about-eyebrow-dot" /> WELCOME TO HOMESPACE</span>
          <h1>More than a property. <span>A place to belong.</span></h1>
          <p>Every great chapter starts somewhere. Discover a smarter, more personal way to buy, rent, and explore the spaces that shape your future.</p>
          <div className="about-actions">
            <Link className="about-btn about-btn-primary" to="/properties">Explore Properties <span aria-hidden="true">↗</span></Link>
            <Link className="about-btn about-btn-outline" to="/contact">Get in Touch <span aria-hidden="true">→</span></Link>
          </div>
          <div className="about-hero-note"><span className="about-note-icon">✓</span> Your next chapter begins here</div>
        </div>
        <div className="about-hero-visual about-reveal">
          <div className="about-image-frame"><img src={HERO_IMAGE} alt="Modern luxury home surrounded by greenery" fetchPriority="high" /></div>
          <div className="about-floating-card"><span className="about-floating-icon">⌂</span><div><strong>Find your kind of home</strong><small>Spaces that fit your lifestyle</small></div></div>
          <div className="about-image-accent" aria-hidden="true" />
        </div>
      </section>

      <section className="about-intro about-reveal">
        <span className="about-kicker">WHO WE ARE</span>
        <h2>Real estate, made <span>human.</span></h2>
        <p>At HomeSpace, we believe property search should feel exciting, not overwhelming. We bring useful information, meaningful choices, and a simpler experience together in one place.</p>
      </section>

      <section className="about-pillars">
        {pillars.map((pillar) => (
          <article className="about-pillar about-reveal" key={pillar.number}>
            <div className="about-pillar-top"><span className="about-pillar-icon" aria-hidden="true">{pillar.icon}</span><span className="about-pillar-number">{pillar.number}</span></div>
            <h3>{pillar.title}</h3><p>{pillar.description}</p>
          </article>
        ))}
      </section>

      <section className="about-story">
        <div className="about-story-visual about-reveal"><img src={STORY_IMAGE} alt="Bright contemporary living room with elegant interior design" loading="lazy" /><div className="about-story-tag">Thoughtfully chosen spaces <span aria-hidden="true">✦</span></div></div>
        <div className="about-story-content about-reveal">
          <span className="about-kicker">WHY HOMESPACE</span>
          <h2>Finding your space should feel <span>effortless.</span></h2>
          <p>Whether you're searching for your first home, a rental, or a new opportunity, we're here to make the journey clearer from the very first click.</p>
          <ul>{benefits.map((benefit) => <li key={benefit}><span aria-hidden="true">✓</span>{benefit}</li>)}</ul>
          <Link className="about-text-link" to="/property-search">Start your property search <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      <section className="about-cta-wrap about-reveal">
        <div className="about-cta">
          <div className="about-cta-glow" aria-hidden="true" />
          <span className="about-cta-kicker">YOUR NEXT CHAPTER AWAITS</span>
          <h2>Ready to find a place <em>to call yours?</em></h2>
          <p>Explore spaces, discover possibilities, and take the next step with HomeSpace.</p>
          <div className="about-cta-actions"><Link className="about-btn about-btn-white" to="/properties">Explore Properties <span aria-hidden="true">↗</span></Link><Link className="about-btn about-btn-glass" to="/contact">Contact Us <span aria-hidden="true">→</span></Link></div>
            
        </div>
      </section>
    
    </main>
  );

}
