
import { useEffect, useState } from "react";
import axios from "axios";
import "./Home.css";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { Link, useNavigate } from "react-router-dom";

const API_BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

const hotelPhotos = [
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1000&q=80",
];

function Home() {
  const navigate = useNavigate();
  const [hotels, setHotels] = useState([]);

  // Fetch hotels and their gallery images
  useEffect(() => {
    const loadHotels = async () => {
      try {
        const response = await axios.get(`${API_BASE}/hotels`);

        const hotelsWithImages = await Promise.all(
          response.data.map(async (hotel) => {
            try {
              const imageResponse = await axios.get(
                `${API_BASE}/hotel-images/hotels/${hotel.id}`
              );

              const images = imageResponse.data || [];

              const primaryImage =
                images.find((image) => image.is_primary) || images[0];

              return {
                ...hotel,
                main_image_url: primaryImage
                  ? primaryImage.image_url.startsWith("http")
                    ? primaryImage.image_url
                    : `${API_BASE}${primaryImage.image_url}`
                  : null,
              };
            } catch (error) {
              console.error(
                `Error fetching images for ${hotel.name}:`,
                error
              );

              return {
                ...hotel,
                main_image_url: null,
              };
            }
          })
        );

        setHotels(hotelsWithImages);
      } catch (error) {
        console.error("Error fetching hotels:", error);
      }
    };

    loadHotels();
  }, []);

  return (
    <>
      <Navbar />

      <main className="home-page">

        {/* HERO */}
        <section className="hero-section">
          <div className="hero-overlay"></div>

          <div className="hero-content">
            <span className="hero-tag">
              ✦ EXPERIENCE COMFORT ✦
            </span>

            <h1>
              Your Perfect Stay,
              <br />
              <span>Made Simple.</span>
            </h1>

            <p>
              Discover beautiful hotels, choose your perfect room,
              and book your stay with confidence through StayEase.
            </p>

            <button
              className="explore-btn"
              onClick={() => navigate("/hotels")}
            >
              Explore Hotels
              <span>→</span>
            </button>
          </div>
        </section>

        {/* SERVICES */}
        <section className="services-section">
          <div className="section-heading">
            <span>WHAT WE OFFER</span>
            <h2>A Better Way to Stay</h2>
            <div className="gold-line"></div>
          </div>

          <div className="services-container">
            <div className="service-card">
              <div className="service-icon">🏨</div>
              <h3>Find Your Hotel</h3>
              <p>
                Explore carefully selected hotels and discover
                a stay that matches your preferences.
              </p>
            </div>

            <div className="service-card">
              <div className="service-icon">🛏️</div>
              <h3>Easy Booking</h3>
              <p>
                Choose your preferred room and complete your
                reservation through a simple booking process.
              </p>
            </div>

            <div className="service-card">
              <div className="service-icon">📅</div>
              <h3>Manage Your Stay</h3>
              <p>
                Keep track of your reservations and manage
                your bookings whenever you need.
              </p>
            </div>
          </div>
        </section>

        {/* FEATURED HOTELS */}
        <section className="featured-hotels-section">
          <div className="section-heading">
            <span>DISCOVER YOUR NEXT DESTINATION</span>
            <h2>Featured Hotels</h2>
            <div className="gold-line"></div>
          </div>

          <div className="featured-hotels-container">
            {hotels.length === 0 ? (
              <div className="no-hotels">
                <p>No hotels available at the moment.</p>
              </div>
            ) : (
              hotels.map((hotel) => (
                <div
                  className="featured-hotel-card"
                  key={hotel.id}
                >
                  <div className="hotel-image-wrapper">
                    <img
                      className="featured-hotel-image"
                      src={
                        hotel.main_image_url ||
                        hotelPhotos[hotel.id % hotelPhotos.length]
                      }
                      alt={`${hotel.name} hotel`}
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = hotelPhotos[0];
                      }}
                    />

                    <div className="hotel-image-label">
                      STAYEASE
                    </div>
                  </div>

                  <div className="featured-hotel-content">
                    <h3>{hotel.name}</h3>

                    <p className="hotel-location">
                      📍 {hotel.location}
                    </p>

                    <p className="hotel-description">
                      {hotel.description ||
                        "A comfortable and memorable stay awaits you."}
                    </p>

                    <Link
                      to={`/hotels/${hotel.id}`}
                      className="view-rooms-btn"
                    >
                      View Rooms
                      <span>→</span>
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>

          {hotels.length > 0 && (
            <div className="view-all-hotels">
              <Link to="/hotels">
                View All Hotels →
              </Link>
            </div>
          )}
        </section>

        {/* HOW IT WORKS */}
        <section className="how-it-works">
          <div className="section-heading">
            <span>SIMPLE &amp; CONVENIENT</span>
            <h2>How StayEase Works</h2>
            <div className="gold-line"></div>
          </div>

          <div className="steps-container">
            <div className="step-card">
              <div className="step-number">01</div>
              <h3>Search</h3>
              <p>
                Browse hotels and find a destination
                that suits your plans.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">02</div>
              <h3>Select</h3>
              <p>
                Explore available rooms and choose
                the one that fits your needs.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">03</div>
              <h3>Book</h3>
              <p>
                Complete your reservation and get
                ready for your stay.
              </p>
            </div>
          </div>
        </section>

        {/* WHY STAYEASE */}
        <section className="why-section">
          <div className="why-content">
            <div className="section-heading">
              <span>THE STAYEASE DIFFERENCE</span>
              <h2>Stay Somewhere You'll Love</h2>
              <div className="gold-line"></div>
            </div>

            <p>
              StayEase brings hotel discovery and room booking
              together in one simple experience. Find a place
              that feels right, choose your room, and manage
              your reservation with ease.
            </p>

            <div className="why-highlights">
              <div>
                <strong>01</strong>
                <span>Easy Discovery</span>
              </div>

              <div>
                <strong>02</strong>
                <span>Simple Booking</span>
              </div>

              <div>
                <strong>03</strong>
                <span>Convenient Management</span>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="faq-section">
          <div className="section-heading">
            <span>NEED TO KNOW?</span>
            <h2>Frequently Asked Questions</h2>
            <div className="gold-line"></div>
          </div>

          <div className="faq-container">
            <details className="faq-item">
              <summary>
                <span>How can I book a room?</span>
                <b>+</b>
              </summary>

              <p>
                Select a hotel, choose an available room,
                provide your booking details, and complete
                the reservation.
              </p>
            </details>

            <details className="faq-item">
              <summary>
                <span>Do I need an account to book?</span>
                <b>+</b>
              </summary>

              <p>
                Yes. You need to register and log in before
                making a hotel reservation.
              </p>
            </details>

            <details className="faq-item">
              <summary>
                <span>Can I cancel my booking?</span>
                <b>+</b>
              </summary>

              <p>
                Yes. Eligible reservations can be cancelled
                from your My Bookings page.
              </p>
            </details>

            <details className="faq-item">
              <summary>
                <span>How can I view my bookings?</span>
                <b>+</b>
              </summary>

              <p>
                Log in to your account and open My Bookings
                to view your reservations and their details.
              </p>
            </details>
          </div>
        </section>

      </main>

      <Footer />
    </>
  );
}

export default Home;
