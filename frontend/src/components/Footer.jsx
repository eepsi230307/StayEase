import { Link } from "react-router-dom";
import "./Footer.css";

function Footer() {
  return (
    <footer className="footer">

      <div className="footer-container">

        {/* BRAND */}
        <div className="footer-brand">

          <Link to="/" className="footer-brand-name">
            <span>Stay</span><strong>Ease</strong>
          </Link>

          <div className="footer-brand-line">
            HOTELS · STAYS · MADE EASY.
          </div>

          <p className="footer-description">
            Find your perfect stay with simple,
            comfortable, and convenient hotel booking.
          </p>

        </div>


        {/* QUICK LINKS */}
        <div className="footer-section">

          <h3>Quick Links</h3>

          <Link to="/">Home</Link>
          <Link to="/hotels">Hotels</Link>
          <Link to="/profile">My Profile</Link>
          <Link to="/my-bookings">My Bookings</Link>

        </div>


        {/* SUPPORT */}
        <div className="footer-section">

          <h3>Support</h3>

          <Link to="/#faq">Help Center</Link>
          <Link to="/#contact">Contact Us</Link>
          <Link to="/#faq">FAQs</Link>

        </div>


        {/* CONTACT */}
        <div className="footer-section">

          <h3>Contact</h3>

          <p>
            <span className="contact-icon">✉</span>
            support@stayease.com
          </p>

          <p>
            <span className="contact-icon">☎</span>
            +91 9876543210
          </p>

        </div>

      </div>


      {/* BOTTOM */}
      <div className="footer-bottom">

        <p>
          © 2026 StayEase. All rights reserved.
        </p>

        <span>
          Made for better stays.
        </span>

      </div>

    </footer>
  );
}

export default Footer;