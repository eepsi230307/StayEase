
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./HotelDetails.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const imageUrl = (path) =>
  path?.startsWith("http") ? path : `${API_BASE}${path || ""}`;

const hotelPhotos = [
  "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1400&q=85",
];

const roomFallbackPhotos = [
  "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=80",
];

const normalizeAcType = (value = "") =>
  String(value).toLowerCase().replace(/[\s_-]/g, "");

function HotelDetails() {
  const { hotelId } = useParams();
  const navigate = useNavigate();

  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [hotelImages, setHotelImages] = useState([]);
  const [roomImages, setRoomImages] = useState({});
  const [bookingType, setBookingType] = useState("overnight");
  const [error, setError] = useState("");

  // ROOM FILTERS
  const [acFilter, setAcFilter] = useState("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minCapacity, setMinCapacity] = useState("all");
  const [roomTypeFilter, setRoomTypeFilter] = useState("all");

  // LOAD HOTEL, HOTEL GALLERY, ROOMS AND ROOM GALLERIES
  useEffect(() => {
    const loadHotelDetails = async () => {
      setError("");

      try {
        const hotelResponse = await axios.get(
          `${API_BASE}/hotels/${hotelId}`
        );

        const hotelData = hotelResponse.data;
        setHotel(hotelData);

        setBookingType(
          hotelData.booking_type === "hourly"
            ? "hourly"
            : "overnight"
        );
      } catch {
        setError("Unable to load hotel details.");
        return;
      }

      try {
        const imageResponse = await axios.get(
          `${API_BASE}/hotel-images/hotels/${hotelId}`
        );

        setHotelImages(imageResponse.data);
      } catch {
        setHotelImages([]);
      }

      try {
        const roomsResponse = await axios.get(
          `${API_BASE}/hotels/${hotelId}/rooms`
        );

        const roomData = roomsResponse.data;
        setRooms(roomData);

        const imageResults = await Promise.all(
          roomData.map(async (room) => {
            try {
              const imageResponse = await axios.get(
                `${API_BASE}/room-images/rooms/${room.id}`
              );

              return [room.id, imageResponse.data];
            } catch {
              return [room.id, []];
            }
          })
        );

        setRoomImages(Object.fromEntries(imageResults));
      } catch {
        setRooms([]);
        setRoomImages({});
        setError("Unable to load rooms.");
      }
    };

    loadHotelDetails();
  }, [hotelId]);

  // ROOM TYPES FOR FILTER
  const roomTypes = useMemo(() => {
    const types = rooms
      .map((room) => room.room_type)
      .filter(Boolean);

    return [...new Set(types)];
  }, [rooms]);

  // FILTER ROOMS
  const filteredRooms = useMemo(() => {
    return rooms.filter((room) => {
      if (
        acFilter !== "all" &&
        normalizeAcType(room.ac_type) !== normalizeAcType(acFilter)
      ) {
        return false;
      }

      const roomPrice =
        bookingType === "hourly"
          ? Number(room.hourly_price || 0)
          : Number(room.price || 0);

      if (minPrice !== "" && roomPrice < Number(minPrice)) {
        return false;
      }

      if (maxPrice !== "" && roomPrice > Number(maxPrice)) {
        return false;
      }

      if (
        minCapacity !== "all" &&
        Number(room.capacity || 0) < Number(minCapacity)
      ) {
        return false;
      }

      if (
        roomTypeFilter !== "all" &&
        String(room.room_type || "").toLowerCase() !==
          roomTypeFilter.toLowerCase()
      ) {
        return false;
      }

      return true;
    });
  }, [
    rooms,
    acFilter,
    minPrice,
    maxPrice,
    minCapacity,
    roomTypeFilter,
    bookingType,
  ]);

  // CLEAR FILTERS
  const clearFilters = () => {
    setAcFilter("all");
    setMinPrice("");
    setMaxPrice("");
    setMinCapacity("all");
    setRoomTypeFilter("all");
  };

  // SELECT ROOM
  const handleSelectRoom = (room) => {
    navigate(`/booking/${room.id}`, {
      state: {
        room,
        bookingType,
        hotel,
      },
    });
  };

  // HOTEL PRIMARY IMAGE
  const primaryHotelImage =
    hotelImages.find((image) => image.is_primary) || hotelImages[0];

  const hotelMainImage = primaryHotelImage
    ? imageUrl(primaryHotelImage.image_url)
    : hotelPhotos[hotel?.id % hotelPhotos.length];

  return (
    <>
      <Navbar />

      <main className="hotel-details-page">
        {error && <p className="error-message">{error}</p>}

        {hotel && (
          <>
            {/* HOTEL INFORMATION */}
            <section className="hotel-details-header">
              <img
                className="hotel-details-image"
                src={hotelMainImage}
                alt={`${hotel.name} property`}
                onError={(event) => {
                  event.currentTarget.src = hotelPhotos[0];
                }}
              />

              <h1>{hotel.name}</h1>

              <p>📍 {hotel.location}</p>

              <p>{hotel.description}</p>

              <p>
                <strong>Booking options:</strong>{" "}
                {hotel.booking_type === "both"
                  ? "Hourly and Overnight"
                  : hotel.booking_type === "hourly"
                  ? "Hourly"
                  : "Overnight"}
              </p>

              {hotel.booking_type === "both" && (
                <div className="booking-type-choice">
                  <label htmlFor="bookingType">
                    <strong>Choose booking type: </strong>
                  </label>

                  <select
                    id="bookingType"
                    value={bookingType}
                    onChange={(event) =>
                      setBookingType(event.target.value)
                    }
                  >
                    <option value="overnight">Overnight</option>
                    <option value="hourly">Hourly</option>
                  </select>
                </div>
              )}
            </section>

            {/* HOTEL PHOTO GALLERY */}
            {hotelImages.length > 0 && (
              <section className="hotel-gallery-section">
                <h2>Hotel Gallery</h2>

                <div className="hotel-gallery-grid">
                  {hotelImages.map((image) => (
                    <img
                      key={image.id}
                      src={imageUrl(image.image_url)}
                      alt={`${hotel.name} gallery`}
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.src = hotelPhotos[0];
                      }}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* ROOMS SECTION */}
        <section className="rooms-section">
          <div className="rooms-heading">
            <div>
              <h2>Available Rooms</h2>
              <p>Find a room that matches your preferences.</p>
            </div>

            {(acFilter !== "all" ||
              minPrice !== "" ||
              maxPrice !== "" ||
              minCapacity !== "all" ||
              roomTypeFilter !== "all") && (
              <button
                type="button"
                className="clear-filters-btn"
                onClick={clearFilters}
              >
                Clear Filters
              </button>
            )}
          </div>

          {/* ROOM FILTERS */}
          <div className="room-filters">
            <div className="filter-group">
              <label htmlFor="acFilter">AC Type</label>

              <select
                id="acFilter"
                value={acFilter}
                onChange={(event) => setAcFilter(event.target.value)}
              >
                <option value="all">All</option>
                <option value="AC">AC</option>
                <option value="Non-AC">Non-AC</option>
              </select>
            </div>

            <div className="filter-group">
              <label htmlFor="minPrice">Min Price</label>

              <input
                id="minPrice"
                type="number"
                min="0"
                placeholder="₹ Min"
                value={minPrice}
                onChange={(event) => setMinPrice(event.target.value)}
              />
            </div>

            <div className="filter-group">
              <label htmlFor="maxPrice">Max Price</label>

              <input
                id="maxPrice"
                type="number"
                min="0"
                placeholder="₹ Max"
                value={maxPrice}
                onChange={(event) => setMaxPrice(event.target.value)}
              />
            </div>

            <div className="filter-group">
              <label htmlFor="capacityFilter">Guests</label>

              <select
                id="capacityFilter"
                value={minCapacity}
                onChange={(event) =>
                  setMinCapacity(event.target.value)
                }
              >
                <option value="all">Any capacity</option>
                <option value="1">1+ guests</option>
                <option value="2">2+ guests</option>
                <option value="3">3+ guests</option>
                <option value="4">4+ guests</option>
                <option value="5">5+ guests</option>
                <option value="6">6+ guests</option>
              </select>
            </div>

            <div className="filter-group">
              <label htmlFor="roomTypeFilter">Room Type</label>

              <select
                id="roomTypeFilter"
                value={roomTypeFilter}
                onChange={(event) =>
                  setRoomTypeFilter(event.target.value)
                }
              >
                <option value="all">All room types</option>

                {roomTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* FILTER RESULT COUNT */}
          <div className="room-results-info">
            <span>
              Showing <strong>{filteredRooms.length}</strong> of{" "}
              <strong>{rooms.length}</strong> rooms
            </span>
          </div>

          {rooms.length === 0 && !error && (
            <p className="empty-rooms">
              No rooms available for this hotel.
            </p>
          )}

          {rooms.length > 0 && filteredRooms.length === 0 && (
            <div className="no-filter-results">
              <h3>No rooms match your filters</h3>
              <p>
                Try changing your price, capacity, AC type, or room type.
              </p>

              <button
                type="button"
                className="clear-filters-btn"
                onClick={clearFilters}
              >
                Clear Filters
              </button>
            </div>
          )}

          {/* ROOM CARDS */}
          <div className="room-cards">
            {filteredRooms.map((room) => {
              const images = roomImages[room.id] || [];

              const roomMainImage = images[0]
                ? imageUrl(images[0].image_url)
                : roomFallbackPhotos[room.id % roomFallbackPhotos.length];

              return (
                <div className="room-card" key={room.id}>
                  <div className="room-card-top">
                    <h3>Room {room.room_number}</h3>

                    <span
                      className={
                        room.is_available
                          ? "room-status available"
                          : "room-status unavailable"
                      }
                    >
                      {room.is_available ? "Available" : "Unavailable"}
                    </span>
                  </div>

                  {/* ROOM MAIN IMAGE */}
                  <img
                    className="room-card-image"
                    src={roomMainImage}
                    alt={`${room.room_type || "Hotel"} room`}
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.src = roomFallbackPhotos[0];
                    }}
                  />

                  {/* ROOM GALLERY */}
                  {images.length > 1 && (
                    <div className="room-gallery-grid">
                      {images.slice(1).map((image) => (
                        <img
                          key={image.id}
                          src={imageUrl(image.image_url)}
                          alt={`Room ${room.room_number}`}
                          loading="lazy"
                          onError={(event) => {
                            event.currentTarget.src =
                              roomFallbackPhotos[0];
                          }}
                        />
                      ))}
                    </div>
                  )}

                  <p>
                    <strong>Type:</strong> {room.room_type || "Standard"}
                  </p>

                  <p>
                    <strong>AC:</strong> {room.ac_type || "Not specified"}
                  </p>

                  <p>
                    <strong>Capacity:</strong> {room.capacity || 0} guests
                  </p>

                  {bookingType === "hourly" ? (
                    <p className="room-price">
                      ₹{room.hourly_price ?? 0} <span>per hour</span>
                    </p>
                  ) : (
                    <p className="room-price">
                      ₹{room.price ?? 0} <span>per night</span>
                    </p>
                  )}

                  <button
                    className="book-btn"
                    disabled={!room.is_available}
                    onClick={() => handleSelectRoom(room)}
                  >
                    {room.is_available ? "Select Room" : "Not Available"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}

export default HotelDetails;
