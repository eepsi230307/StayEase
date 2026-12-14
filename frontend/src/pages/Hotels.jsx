
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import "./Hotels.css";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const imageUrl = (path) =>
  path?.startsWith("http") ? path : `${API_BASE}${path || ""}`;

const hotelPhotos = [
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1000&q=80",
];

function Hotels() {
  const [hotels, setHotels] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [bookingType, setBookingType] = useState("all");
  const [error, setError] = useState("");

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

              const images = imageResponse.data;
              const primaryImage =
                images.find((image) => image.is_primary) || images[0];

              return {
                ...hotel,
                main_image_url: primaryImage
                  ? imageUrl(primaryImage.image_url)
                  : null,
              };
            } catch {
              return {
                ...hotel,
                main_image_url: null,
              };
            }
          })
        );

        setHotels(hotelsWithImages);
      } catch {
        setError("Unable to load hotels.");
      }
    };

    loadHotels();
  }, []);

  const filteredHotels = hotels.filter((hotel) => {
    const search = searchTerm.toLowerCase();

    const matchesSearch =
      (hotel.name || "").toLowerCase().includes(search) ||
      (hotel.location || "").toLowerCase().includes(search);

    const hotelType = hotel.booking_type || "overnight";

    const matchesBookingType =
      bookingType === "all" ||
      hotelType === "both" ||
      hotelType === bookingType;

    return matchesSearch && matchesBookingType;
  });

  return (
    <>
      <Navbar />

      <main className="hotels-page">
        <section className="hotels-header">
          <h1>Explore Hotels</h1>
          <p>Find a comfortable stay for your next journey.</p>
        </section>

        <section className="hotels-list-section">
          <div className="hotel-search-container">
            <input
              type="text"
              placeholder="Search by hotel name or location..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />

            <select
              value={bookingType}
              onChange={(event) => setBookingType(event.target.value)}
              aria-label="Filter hotels by booking type"
            >
              <option value="all">All Booking Types</option>
              <option value="overnight">Overnight</option>
              <option value="hourly">Hourly</option>
            </select>
          </div>

          {error && <p className="error-message">{error}</p>}

          <div className="hotels-grid">
            {filteredHotels.length === 0 ? (
              <p>No hotels found matching your search.</p>
            ) : (
              filteredHotels.map((hotel) => (
                <div className="hotel-list-card" key={hotel.id}>
                  <img
                    className="hotel-card-image"
                    src={
                      hotel.main_image_url ||
                      hotelPhotos[hotel.id % hotelPhotos.length]
                    }
                    alt={`${hotel.name} hotel`}
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.src = hotelPhotos[0];
                    }}
                  />

                  <div className="hotel-list-info">
                    <h2>{hotel.name}</h2>

                    <p className="hotel-location">
                      📍 {hotel.location}
                    </p>

                    <p>
                      {hotel.description ||
                        "Enjoy a comfortable stay with us."}
                    </p>

                    <div className="hotel-booking-type">
                      {hotel.booking_type === "both"
                        ? "HOURLY & OVERNIGHT"
                        : hotel.booking_type === "hourly"
                        ? "HOURLY"
                        : "OVERNIGHT"}
                    </div>

                    <Link
                      to={`/hotels/${hotel.id}`}
                      className="view-rooms-btn"
                    >
                      View Rooms
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}

export default Hotels;
