import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./HotelAdminDashboard.css";

const API_URL = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const titleCase = (value = "") =>
  String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

function HotelAdminDashboard() {
  const navigate = useNavigate();

  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(null);
  const [hotelImages, setHotelImages] = useState([]);
  const [roomImages, setRoomImages] = useState({});
  const [galleryMessage, setGalleryMessage] = useState("");
  const [galleryLoading, setGalleryLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [roomsError, setRoomsError] = useState("");
  const [bookingsError, setBookingsError] = useState("");
  const [reviewsError, setReviewsError] = useState("");

  const [showRoomForm, setShowRoomForm] = useState(false);
  const [roomMessage, setRoomMessage] = useState("");
  const [roomLoading, setRoomLoading] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [editRoomForm, setEditRoomForm] = useState({});
  const [editRoomMessage, setEditRoomMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const [search, setSearch] = useState("");
  const [showOnlyActiveBookings, setShowOnlyActiveBookings] = useState(false);
  const [activeNav, setActiveNav] = useState("Dashboard");
  const [revenuePeriod, setRevenuePeriod] = useState("This Month");
  const [revenueData, setRevenueData] = useState({ total_revenue: 0, points: [] });
  const [revenueError, setRevenueError] = useState("");

  const [roomForm, setRoomForm] = useState({
    room_number: "",
    room_type: "",
    ac_type: "AC",
    capacity: 2,
    max_extra_persons: 0,
    extra_bed_price: 0,
    price: "",
    hourly_price: "",
  });

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("access_token")}`,
  });

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user_role");
    navigate("/login");
  };

  const fetchHotel = async () => {
    const response = await axios.get(
      `${API_URL}/hotels/hotel-admin/my-hotel`,
      { headers: getHeaders() }
    );
    setHotel(response.data);
    const imagesResponse = await axios.get(
      `${API_URL}/hotel-images/hotels/${response.data.id}`
    );
    setHotelImages(imagesResponse.data || []);
  };

  const fetchRoomGallery = async (roomId) => {
    try {
      const response = await axios.get(
        `${API_URL}/room-images/rooms/${roomId}`
      );
      setRoomImages((previous) => ({ ...previous, [roomId]: response.data || [] }));
    } catch (err) {
      console.error(`Unable to load images for room ${roomId}`, err);
    }
  };

  const fetchRooms = async () => {
    try {
      setRoomsError("");
      const response = await axios.get(
        `${API_URL}/hotels/hotel-admin/my-hotel/rooms`,
        { headers: getHeaders() }
      );
      setRooms(response.data);
      await Promise.all((response.data || []).map((room) => fetchRoomGallery(room.id)));
    } catch (err) {
      setRoomsError(
        err.response?.data?.detail || "Unable to load rooms."
      );
    }
  };

  const fetchBookings = async () => {
    try {
      setBookingsError("");
      const response = await axios.get(
        `${API_URL}/bookings/admin/all`,
        { headers: getHeaders() }
      );
      setBookings(response.data);
    } catch (err) {
      setBookingsError(
        err.response?.data?.detail || "Unable to load bookings."
      );
    }
  };

  const fetchReviews = async () => {
    try {
      setReviewsError("");
      const response = await axios.get(
        `${API_URL}/hotel-admin/my-hotel/reviews`,
        { headers: getHeaders() }
      );
      setReviews(response.data);
    } catch (err) {
      setReviewsError(
        err.response?.data?.detail || "Unable to load reviews."
      );
    }
  };

  const fetchRevenue = async (period = revenuePeriod) => {
    try {
      setRevenueError("");
      const response = await axios.get(
        `${API_URL}/payments/hotel-admin/revenue`,
        {
          params: { period },
          headers: getHeaders(),
        }
      );
      setRevenueData(response.data || { total_revenue: 0, points: [] });
    } catch (err) {
      setRevenueError(
        err.response?.data?.detail || "Unable to load revenue data."
      );
      setRevenueData({ total_revenue: 0, points: [] });
    }
  };

  const fetchRating = async () => {
    try {
      const response = await axios.get(
        `${API_URL}/hotel-admin/my-hotel/rating`,
        { headers: getHeaders() }
      );
      setRating(response.data);
    } catch (err) {
      setReviewsError((previous) =>
        previous
          ? `${previous} Unable to load hotel rating.`
          : err.response?.data?.detail ||
            "Unable to load hotel rating."
      );
    }
  };

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
      await fetchHotel();
    } catch (err) {
      setError(
        err.response?.data?.detail || "Unable to load your hotel."
      );
    }

    await Promise.all([
      fetchRooms(),
      fetchBookings(),
      fetchReviews(),
      fetchRating(),
    ]);

    setLoading(false);
  };

  useEffect(() => {
    loadDashboard();
    // Load dashboard data once when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchRevenue(revenuePeriod);
    // Refresh revenue whenever the selected period changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revenuePeriod]);

  const resetRoomForm = () => {
    setRoomForm({
      room_number: "",
      room_type: "",
      ac_type: "AC",
      capacity: 2,
      max_extra_persons: 0,
      extra_bed_price: 0,
      price: "",
      hourly_price: "",
    });
  };

  const getRoomPayload = (form) => ({
    ...form,
    capacity: Number(form.capacity),
    max_extra_persons: Number(form.max_extra_persons),
    extra_bed_price: Number(form.extra_bed_price),
    price: Number(form.price),
    hourly_price: Number(form.hourly_price),
  });

  const handleAddRoom = async (event) => {
    event.preventDefault();

    if (!hotel) {
      setRoomMessage("Hotel details are not loaded yet.");
      return;
    }

    setRoomLoading(true);
    setRoomMessage("");

    try {
      const response = await axios.post(
        `${API_URL}/rooms/`,
        {
          ...getRoomPayload(roomForm),
          hotel_id: hotel.id,
        },
        { headers: getHeaders() }
      );

      setRooms((previous) => [...previous, response.data]);
      setRoomMessage("Room added successfully!");
      resetRoomForm();
      setShowRoomForm(false);
    } catch (err) {
      setRoomMessage(
        err.response?.data?.detail || "Unable to add room."
      );
    } finally {
      setRoomLoading(false);
    }
  };

  const startEditRoom = (room) => {
    setEditingRoomId(room.id);
    setEditRoomForm({
      room_number: room.room_number ?? "",
      room_type: room.room_type ?? "",
      ac_type: room.ac_type ?? "AC",
      capacity: room.capacity ?? 2,
      max_extra_persons: room.max_extra_persons ?? 0,
      extra_bed_price: room.extra_bed_price ?? 0,
      price: room.price ?? "",
      hourly_price: room.hourly_price ?? "",
    });
    setEditRoomMessage("");
    setRoomMessage("");
  };

  const handleUpdateRoom = async (event) => {
    event.preventDefault();
    setEditRoomMessage("");

    try {
      const payload = getRoomPayload(editRoomForm);
      const response = await axios.patch(
        `${API_URL}/rooms/${editingRoomId}`,
        payload,
        { headers: getHeaders() }
      );

      setRooms((previous) =>
        previous.map((room) =>
          room.id === editingRoomId
            ? {
                ...room,
                ...payload,
                ...(response.data &&
                typeof response.data === "object"
                  ? response.data
                  : {}),
              }
            : room
        )
      );

      setEditingRoomId(null);
      setEditRoomForm({});
      setEditRoomMessage("Room updated successfully!");
    } catch (err) {
      setEditRoomMessage(
        err.response?.data?.detail || "Unable to update room."
      );
    }
  };

  const handleDeleteRoom = async (roomId) => {
    if (!window.confirm(`Are you sure you want to delete room ${roomId}?`)) {
      return;
    }

    setRoomsError("");
    setEditRoomMessage("");

    try {
      await axios.delete(`${API_URL}/rooms/${roomId}`, {
        headers: getHeaders(),
      });

      setRooms((previous) =>
        previous.filter((room) => room.id !== roomId)
      );

      if (editingRoomId === roomId) {
        setEditingRoomId(null);
        setEditRoomForm({});
      }

      setEditRoomMessage("Room deleted successfully!");
    } catch (err) {
      setRoomsError(
        err.response?.data?.detail || "Unable to delete room."
      );
    }
  };

  const handleToggleAvailability = async (room) => {
    setRoomsError("");
    const newAvailability = !room.is_available;

    try {
      const response = await axios.patch(
        `${API_URL}/rooms/${room.id}`,
        { is_available: newAvailability },
        { headers: getHeaders() }
      );

      setRooms((previous) =>
        previous.map((item) =>
          item.id === room.id
            ? {
                ...item,
                is_available:
                  response.data?.is_available ?? newAvailability,
              }
            : item
        )
      );
    } catch (err) {
      setRoomsError(
        err.response?.data?.detail ||
          "Unable to update room availability."
      );
    }
  };

  const imageUrl = (path) =>
    path?.startsWith("http") ? path : `${API_URL}${path || ""}`;

  const uploadHotelImages = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length || !hotel) return;
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    setGalleryLoading(true);
    setGalleryMessage("");
    try {
      const response = await axios.post(
        `${API_URL}/hotel-images/hotels/${hotel.id}`,
        formData,
        { headers: { ...getHeaders(), "Content-Type": "multipart/form-data" } }
      );
      setHotelImages((previous) => [...previous, ...(response.data || [])]);
      setGalleryMessage("Hotel photos uploaded successfully.");
    } catch (err) {
      setGalleryMessage(err.response?.data?.detail || "Unable to upload hotel photos.");
    } finally {
      setGalleryLoading(false);
    }
  };

  const uploadRoomImages = async (roomId, files) => {
    if (!files?.length) return;
    const formData = new FormData();
    Array.from(files).forEach((file) => formData.append("files", file));
    setGalleryLoading(true);
    setGalleryMessage("");
    try {
      const response = await axios.post(
        `${API_URL}/room-images/rooms/${roomId}`,
        formData,
        { headers: { ...getHeaders(), "Content-Type": "multipart/form-data" } }
      );
      setRoomImages((previous) => ({
        ...previous,
        [roomId]: [...(previous[roomId] || []), ...(response.data || [])],
      }));
      setGalleryMessage(`Photos uploaded for room ${roomId}.`);
    } catch (err) {
      setGalleryMessage(err.response?.data?.detail || "Unable to upload room photos.");
    } finally {
      setGalleryLoading(false);
    }
  };

  const replaceGalleryImage = async (kind, imageId, file, roomId = null) => {
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    setGalleryLoading(true);
    setGalleryMessage("");
    try {
      const endpoint = kind === "hotel" ? "hotel-images" : "room-images";
      const response = await axios.put(`${API_URL}/${endpoint}/${imageId}`, formData, {
        headers: { ...getHeaders(), "Content-Type": "multipart/form-data" },
      });
      if (kind === "hotel") {
        setHotelImages((previous) => previous.map((image) => image.id === imageId ? response.data : image));
      } else {
        setRoomImages((previous) => ({
          ...previous,
          [roomId]: (previous[roomId] || []).map((image) => image.id === imageId ? response.data : image),
        }));
      }
      setGalleryMessage("Photo replaced successfully.");
    } catch (err) {
      setGalleryMessage(err.response?.data?.detail || "Unable to replace photo.");
    } finally {
      setGalleryLoading(false);
    }
  };

  const setPrimaryHotelImage = async (imageId) => {
    try {
      const response = await axios.patch(
        `${API_URL}/hotel-images/${imageId}/primary`, {},
        { headers: getHeaders() }
      );
      setHotelImages((previous) => previous.map((image) => ({
        ...image, is_primary: image.id === response.data.id,
      })));
      setGalleryMessage("Main hotel photo updated.");
    } catch (err) {
      setGalleryMessage(err.response?.data?.detail || "Unable to set main photo.");
    }
  };

  const deleteGalleryImage = async (kind, imageId, roomId = null) => {
    if (!window.confirm("Delete this photo?")) return;
    try {
      const endpoint = kind === "hotel" ? "hotel-images" : "room-images";
      await axios.delete(`${API_URL}/${endpoint}/${imageId}`, { headers: getHeaders() });
      if (kind === "hotel") {
        const response = await axios.get(`${API_URL}/hotel-images/hotels/${hotel.id}`);
        setHotelImages(response.data || []);
      } else {
        const response = await axios.get(`${API_URL}/room-images/rooms/${roomId}`);
        setRoomImages((previous) => ({ ...previous, [roomId]: response.data || [] }));
      }
      setGalleryMessage("Photo deleted successfully.");
    } catch (err) {
      setGalleryMessage(err.response?.data?.detail || "Unable to delete photo.");
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm(`Cancel booking #${bookingId}?`)) return;

    setActionMessage("");

    try {
      const response = await axios.patch(
        `${API_URL}/bookings/admin/${bookingId}/cancel`,
        {},
        { headers: getHeaders() }
      );

      setBookings((previous) =>
        previous.map((booking) =>
          booking.id === bookingId
            ? { ...booking, ...response.data }
            : booking
        )
      );

      setActionMessage(`Booking #${bookingId} cancelled successfully.`);
    } catch (err) {
      setActionMessage(
        err.response?.data?.detail || "Unable to cancel booking."
      );
    }
  };

  const availableRooms = rooms.filter(
    (room) => room.is_available
  ).length;
  const unavailableRooms = rooms.length - availableRooms;

  // Active = valid pending, confirmed, or checked-in reservations
  // whose checkout date/time has not passed.
  const isActiveBooking = (booking) => {
    const status = String(booking.status || "").toLowerCase();

    if (!["pending", "confirmed", "checked_in"].includes(status)) {
      return false;
    }

    const now = new Date();

    // Exclude bookings whose stay has already ended.
    if (booking.check_out) {
      const checkout = new Date(booking.check_out);
      if (Number.isNaN(checkout.getTime())) return false;

      // Date-only checkout values remain active through that calendar day.
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(booking.check_out))) {
        checkout.setHours(23, 59, 59, 999);
      }

      if (checkout < now) return false;
    }

    // Pending bookings expire after the API-provided expiry time.
    // If expires_at is not returned, use created_at + 15 minutes.
    if (status === "pending") {
      let expiry = booking.expires_at
        ? new Date(booking.expires_at)
        : booking.created_at
          ? new Date(new Date(booking.created_at).getTime() + 15 * 60 * 1000)
          : null;

      if (expiry && !Number.isNaN(expiry.getTime()) && expiry <= now) {
        return false;
      }
    }

    return true;
  };

  const activeBookings = bookings.filter(isActiveBooking).length;

  const uniqueGuests = new Set(
    bookings.map((booking) => booking.user?.id ?? booking.user?.email)
      .filter(Boolean)
  ).size;

  const totalRevenue = Number(revenueData?.total_revenue || 0);

  const averageRating = rating?.average_rating;
  const totalReviews = rating?.total_reviews ?? reviews.length;

  const filteredBookings = useMemo(() => {
    let result = showOnlyActiveBookings
      ? bookings.filter(isActiveBooking)
      : bookings;

    const term = search.trim().toLowerCase();
    if (!term) return result;

    return result.filter((booking) =>
      [
        booking.id,
        booking.user?.name,
        booking.user?.email,
        booking.room?.room_number,
        booking.status,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [bookings, search, showOnlyActiveBookings]);

  const roomTypeStats = useMemo(() => {
    const counts = {};

    rooms.forEach((room) => {
      const type = room.room_type || "Other";
      counts[type] = (counts[type] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, count]) => ({
        name,
        count,
        occupied: rooms.length
          ? Math.round(((count / rooms.length) * 100))
          : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
  }, [rooms]);

  const recentActivity = useMemo(() => {
    const bookingEvents = bookings.slice(0, 3).map((booking) => ({
      id: `booking-${booking.id}`,
      title: `Booking #${booking.id} — ${
        booking.user?.name || "Guest"
      }`,
      detail: `Status: ${titleCase(booking.status || "pending")}`,
      type: "booking",
    }));

    const reviewEvents = reviews.slice(0, 2).map((review) => ({
      id: `review-${review.id}`,
      title: `New review from ${review.user_name || "Guest"}`,
      detail: `${review.rating || 0} star rating`,
      type: "review",
    }));

    return [...bookingEvents, ...reviewEvents].slice(0, 4);
  }, [bookings, reviews]);

  const scrollToSection = (id, label) => {
    setActiveNav(label);
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  if (loading) {
    return (
      <div className="hotel-admin-loading">
        <div className="loading-spinner" />
        <p>Preparing your StayEase dashboard...</p>
      </div>
    );
  }

  return (
    <div className="hotel-admin-dashboard">
      {/* SIDEBAR */}
      <aside className="dashboard-sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">✦</div>
          <div className="brand-name">StayEase</div>
          <div className="brand-caption">HOTEL ADMIN</div>
        </div>

        <nav className="sidebar-nav">
          {[
            ["Dashboard", "⌂", "dashboard-home"],
            ["Hotel Gallery", "▧", "hotel-gallery-section"],
            ["Rooms", "▤", "rooms-section"],
            ["Bookings", "▦", "bookings-section"],
            ["Guests", "♙", "bookings-section"],
            ["Reviews", "☆", "reviews-section"],
            ["Offers & Discounts", "◆", "rooms-section"],
            ["Reports", "▥", "revenue-section"],
            ["Settings", "⚙", "dashboard-home"],
          ].map(([label, icon, id]) => (
            <button
              type="button"
              key={label}
              className={`sidebar-link ${
                activeNav === label ? "active" : ""
              }`}
              onClick={() => scrollToSection(id, label)}
            >
              <span className="sidebar-icon">{icon}</span>
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <button
          type="button"
          className="sidebar-logout"
          onClick={handleLogout}
        >
          <span>⇥</span> Logout
        </button>
      </aside>

      {/* MAIN */}
      <div className="dashboard-main">
        {/* TOP BAR */}
        <header className="dashboard-topbar">
          <button
            type="button"
            className="menu-button"
            aria-label="Go to dashboard"
            onClick={() => scrollToSection("dashboard-home", "Dashboard")}
          >
            ☰
          </button>

          <div className="dashboard-search">
            <span>⌕</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search Guest, Booking ID, Room..."
              aria-label="Search bookings"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="topbar-spacer" />

          <button
            type="button"
            className="notification-button"
            title="Notifications"
            onClick={() =>
              scrollToSection("activity-section", "Dashboard")
            }
          >
            ♧<span className="notification-dot" />
          </button>

          <div className="admin-profile">
            <div className="admin-avatar">A</div>
            <div className="admin-profile-text">
              <span>Admin</span>
              <small>{hotel?.name || "Hotel Admin"}</small>
            </div>
            <span className="profile-chevron">⌄</span>
          </div>
        </header>

        <main className="dashboard-content" id="dashboard-home">
          {error && <div className="alert alert-error">{error}</div>}

          {/* HERO BANNER */}
          <section className="welcome-banner">
            <div className="welcome-copy">
              <p className="welcome-eyebrow">YOUR PROPERTY AT A GLANCE</p>
              <h1>
                Welcome back, Admin! <span>👋</span>
              </h1>
              <p>
                Here&apos;s what&apos;s happening at{" "}
                <strong>{hotel?.name || "your hotel"}</strong> today.
              </p>
              {hotel?.location && (
                <span className="hotel-location">⌖ {hotel.location}</span>
              )}
            </div>
            <div className="banner-quote">
              <span>“</span>
              Great stays
              <br />
              create brighter
              <br />
              tomorrows.
              <i />
            </div>
          </section>

          {/* HOTEL PHOTO GALLERY MANAGEMENT */}
          <section className="management-section gallery-management" id="hotel-gallery-section">
            <div className="section-heading-row">
              <div>
                <p className="section-eyebrow">PROPERTY PHOTOS</p>
                <h2>Manage Hotel Gallery</h2>
                <p className="section-subtitle">Upload, replace, delete photos and choose the main hotel photo customers see.</p>
              </div>
              <label className="primary-button upload-label">
                {galleryLoading ? "Please wait..." : "+ Upload Hotel Photos"}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={galleryLoading} onChange={uploadHotelImages} />
              </label>
            </div>
            {galleryMessage && <div className="inline-message">{galleryMessage}</div>}
            <p className="gallery-help">JPG, PNG or WEBP · Maximum 5 MB per photo · Up to 10 photos per upload.</p>
            <div className="managed-gallery-grid">
              {hotelImages.map((image) => (
                <article className="managed-gallery-card panel" key={image.id}>
                  <img src={imageUrl(image.image_url)} alt="Hotel gallery" />
                  {image.is_primary && <span className="primary-photo-tag">Main photo</span>}
                  <div className="gallery-card-actions">
                    {!image.is_primary && <button type="button" className="secondary-button" onClick={() => setPrimaryHotelImage(image.id)}>Set as main</button>}
                    <label className="secondary-button replace-photo-label">Replace<input type="file" accept="image/jpeg,image/png,image/webp" disabled={galleryLoading} onChange={(event) => { replaceGalleryImage("hotel", image.id, event.target.files?.[0]); event.target.value = ""; }} /></label>
                    <button type="button" className="icon-button danger-icon" onClick={() => deleteGalleryImage("hotel", image.id)} title="Delete photo">×</button>
                  </div>
                </article>
              ))}
            </div>
            {!hotelImages.length && <div className="empty-panel"><h3>No hotel photos yet</h3><p>Upload photos of your exterior, lobby, pool, dining area and facilities.</p></div>}
          </section>

          {/* STATS */}
          <section className="stats-grid">
            <article className="stat-card stat-blue">
              <div className="stat-icon">▤</div>
              <div className="stat-info">
                <p>Total Rooms</p>
                <h2>{rooms.length}</h2>
              </div>
              <button
                type="button"
                className="stat-arrow"
                onClick={() => scrollToSection("rooms-section", "Rooms")}
                aria-label="View rooms"
              >
                ›
              </button>
            </article>

            <article className="stat-card stat-green">
              <div className="stat-icon">▣</div>
              <div className="stat-info">
                <p>Active Bookings</p>
                <h2>{activeBookings}</h2>
              </div>
              <button
                type="button"
                className="stat-arrow"
                onClick={() => {
                  setShowOnlyActiveBookings(true);
                  scrollToSection("bookings-section", "Bookings");
                }}
                aria-label="View active bookings"
              >
                ›
              </button>
            </article>

            <article className="stat-card stat-orange">
              <div className="stat-icon">♙</div>
              <div className="stat-info">
                <p>Total Guests</p>
                <h2>{uniqueGuests}</h2>
              </div>
              <button
                type="button"
                className="stat-arrow"
                onClick={() => scrollToSection("bookings-section", "Guests")}
                aria-label="View guests"
              >
                ›
              </button>
            </article>

            <article className="stat-card stat-purple">
              <div className="stat-icon">▣</div>
              <div className="stat-info">
                <p>Total Revenue</p>
                <h2>{money(totalRevenue)}</h2>
              </div>
              <button
                type="button"
                className="stat-arrow"
                onClick={() =>
                  scrollToSection("revenue-section", "Reports")
                }
                aria-label="View revenue"
              >
                ›
              </button>
            </article>
          </section>

          {/* BOOKINGS + REVENUE */}
          <section className="dashboard-two-column">
            <article className="panel bookings-panel" id="bookings-section">
              <div className="panel-heading">
                <div className="panel-title">
                  <span className="panel-heading-icon">▦</span>
                  <h2>{showOnlyActiveBookings ? "Active Bookings" : "All Bookings"}</h2>
                </div>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setShowOnlyActiveBookings(false);
                    scrollToSection("bookings-table", "Bookings");
                  }}
                >
                  {showOnlyActiveBookings ? "Show All →" : "View All →"}
                </button>
              </div>

              {actionMessage && (
                <div className="inline-message">{actionMessage}</div>
              )}
              {bookingsError && (
                <div className="alert alert-error">{bookingsError}</div>
              )}

              <div className="table-wrap">
                <table className="booking-table" id="bookings-table">
                  <thead>
                    <tr>
                      <th>Booking ID</th>
                      <th>Guest Name</th>
                      <th>Room</th>
                      <th>Check In</th>
                      <th>Check Out</th>
                      <th>Status</th>
                      <th>Amount</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBookings.map((booking) => (
                      <tr key={booking.id}>
                        <td className="booking-id">BKG{booking.id}</td>
                        <td>
                          <div className="guest-cell">
                            <span className="guest-avatar">
                              {(booking.user?.name || "G")
                                .charAt(0)
                                .toUpperCase()}
                            </span>
                            <span>
                              {booking.user?.name || "Guest"}
                              <small>{booking.user?.email || ""}</small>
                            </span>
                          </div>
                        </td>
                        <td>
                          {booking.room?.room_type ||
                            booking.room?.room_number ||
                            "—"}
                        </td>
                        <td>{formatDate(booking.check_in)}</td>
                        <td>{formatDate(booking.check_out)}</td>
                        <td>
                          <span
                            className={`status-badge status-${String(
                              booking.status || "pending"
                            )
                              .toLowerCase()
                              .replaceAll(" ", "-")}`}
                          >
                            {titleCase(booking.status || "Pending")}
                          </span>
                        </td>
                        <td className="amount-cell">
                          {money(
                            booking.total_amount ??
                              booking.total_price ??
                              booking.amount ??
                              booking.price
                          )}
                        </td>
                        <td>
                          {String(booking.status).toLowerCase() !==
                            "cancelled" && (
                            <button
                              type="button"
                              className="table-action"
                              title="Cancel booking"
                              onClick={() =>
                                handleCancelBooking(booking.id)
                              }
                            >
                              ⋮
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredBookings.length === 0 && (
                      <tr>
                        <td colSpan="8" className="empty-cell">
                          {search
                            ? "No bookings match your search."
                            : showOnlyActiveBookings
                              ? "No active bookings right now."
                              : "No bookings found for your hotel."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="panel revenue-panel" id="revenue-section">
              <div className="panel-heading">
                <div className="panel-title">
                  <span className="panel-heading-icon">▥</span>
                  <h2>Revenue Overview</h2>
                </div>
                <select
                  value={revenuePeriod}
                  onChange={(event) => setRevenuePeriod(event.target.value)}
                  className="period-select"
                  aria-label="Revenue period"
                >
                  <option>This Month</option>
                  <option>This Year</option>
                  <option>All Time</option>
                </select>
              </div>

              <div className="revenue-total">
                <h2>{money(totalRevenue)}</h2>
                <span className="growth-pill">↗ Revenue</span>
              </div>
              <p className="muted-label">Total booking revenue</p>

              {revenueError && <p className="error-message">{revenueError}</p>}
              <div className="revenue-chart">
                {(() => {
                  const points = revenueData?.points || [];
                  const values = points.map((point) => Number(point.amount || 0));
                  const maxValue = Math.max(...values, 1);
                  const coordinates = values.map((value, index) => ({
                    x: points.length <= 1 ? 180 : (index / (points.length - 1)) * 360,
                    y: 148 - (value / maxValue) * 138,
                    amount: value,
                    label: points[index]?.label || "",
                  }));
                  const linePoints = coordinates.map((point) => `${point.x},${point.y}`).join(" ");
                  const areaPath = coordinates.length
                    ? `M${coordinates[0].x},${coordinates[0].y} ${coordinates.slice(1).map((point) => `L${point.x},${point.y}`).join(" ")} L360,148 L0,148 Z`
                    : "";
                  return (
                    <>
                      <div className="chart-y-labels">
                        <span>{money(maxValue)}</span>
                        <span>{money(maxValue * 0.75)}</span>
                        <span>{money(maxValue * 0.5)}</span>
                        <span>{money(maxValue * 0.25)}</span>
                        <span>₹0</span>
                      </div>
                      <svg
                        viewBox="0 0 360 170"
                        preserveAspectRatio="none"
                        role="img"
                        aria-label="Revenue trend based on successful payments"
                      >
                        <defs>
                          <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#2477f3" stopOpacity=".25" />
                            <stop offset="100%" stopColor="#2477f3" stopOpacity=".02" />
                          </linearGradient>
                        </defs>
                        {[20, 52, 84, 116, 148].map((y) => (
                          <line key={y} x1="0" y1={y} x2="360" y2={y} className="chart-grid-line" />
                        ))}
                        {coordinates.length > 0 && (
                          <>
                            <path d={areaPath} fill="url(#revenueFill)" />
                            <polyline points={linePoints} className="chart-line" />
                            {coordinates.map((point, index) => (
                              <circle key={`${point.label}-${index}`} cx={point.x} cy={point.y} r="3.5" className="chart-point">
                                <title>{`${point.label}: ${money(point.amount)}`}</title>
                              </circle>
                            ))}
                          </>
                        )}
                      </svg>
                    </>
                  );
                })()}
              </div>
              <div className="chart-x-labels">
                {(revenueData?.points || []).filter((point, index, all) =>
                  index === 0 || index === all.length - 1 || index % Math.max(1, Math.ceil(all.length / 5)) === 0
                ).map((point, index) => (
                  <span key={`${point.label}-${index}`}>{point.label}</span>
                ))}
              </div>
              <p className="chart-note">
                Revenue includes successful payments for this hotel. Refunded, failed, pending and cancelled payments are excluded.
              </p>
            </article>
          </section>

          {/* LOWER DASHBOARD PANELS */}
          <section className="dashboard-three-column">
            <article className="panel availability-panel">
              <div className="panel-heading">
                <div className="panel-title">
                  <span className="panel-heading-icon">▥</span>
                  <h2>Room Availability</h2>
                </div>
              </div>

              <div className="availability-content">
                <div
                  className="availability-donut"
                  style={{
                    background: rooms.length
                      ? `conic-gradient(
                          #18b981 0% ${(availableRooms / rooms.length) * 100}%,
                          #3984f8 ${(availableRooms / rooms.length) * 100}% 100%
                        )`
                      : "#e9edf4",
                  }}
                >
                  <div className="donut-hole">
                    <strong>{rooms.length}</strong>
                    <span>Rooms</span>
                  </div>
                </div>

                <div className="availability-legend">
                  <div>
                    <i className="legend-dot dot-available" />
                    <span>Available</span>
                    <strong>{availableRooms}</strong>
                  </div>
                  <div>
                    <i className="legend-dot dot-occupied" />
                    <span>Unavailable</span>
                    <strong>{unavailableRooms}</strong>
                  </div>
                  <div>
                    <i className="legend-dot dot-maintenance" />
                    <span>Maintenance</span>
                    <strong>—</strong>
                  </div>
                  <div>
                    <i className="legend-dot dot-service" />
                    <span>Out of Service</span>
                    <strong>—</strong>
                  </div>
                </div>
              </div>
            </article>

            <article className="panel popular-panel" id="rooms-section">
              <div className="panel-heading">
                <div className="panel-title">
                  <span className="panel-heading-icon">▥</span>
                  <h2>Popular Room Types</h2>
                </div>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => scrollToSection("room-management", "Rooms")}
                >
                  View All →
                </button>
              </div>

              <div className="popular-room-list">
                {roomTypeStats.length ? (
                  roomTypeStats.map((item, index) => (
                    <div className="popular-room" key={item.name}>
                      <div className={`room-thumb room-thumb-${index + 1}`}>
                        <span>▰</span>
                      </div>
                      <div className="popular-room-info">
                        <strong>{titleCase(item.name)}</strong>
                        <span>
                          {item.count} rooms • {item.occupied}% of inventory
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="empty-text">Add rooms to see room types here.</p>
                )}
              </div>
            </article>

            <article className="panel activity-panel" id="activity-section">
              <div className="panel-heading">
                <div className="panel-title">
                  <span className="panel-heading-icon">◷</span>
                  <h2>Recent Activity</h2>
                </div>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => scrollToSection("bookings-section", "Bookings")}
                >
                  View All →
                </button>
              </div>

              <div className="activity-list">
                {recentActivity.length ? (
                  recentActivity.map((item, index) => (
                    <div className="activity-item" key={item.id}>
                      <span
                        className={`activity-dot activity-dot-${index + 1}`}
                      />
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.detail}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="empty-text">No recent activity yet.</p>
                )}
              </div>
            </article>
          </section>

          {/* ROOM MANAGEMENT */}
          <section className="management-section" id="room-management">
            <div className="section-heading-row">
              <div>
                <p className="section-eyebrow">PROPERTY MANAGEMENT</p>
                <h2>Manage Your Rooms</h2>
                <p className="section-subtitle">
                  Add rooms, update details and manage availability.
                </p>
              </div>
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setShowRoomForm((previous) => !previous);
                  setRoomMessage("");
                }}
              >
                {showRoomForm ? "× Close Form" : "+ Add Room"}
              </button>
            </div>

            {roomMessage && (
              <div className="alert alert-success">{roomMessage}</div>
            )}
            {roomsError && (
              <div className="alert alert-error">{roomsError}</div>
            )}

            {showRoomForm && (
              <form className="room-form panel" onSubmit={handleAddRoom}>
                <h3>Add a New Room</h3>
                <div className="form-grid">
                  <label>
                    Room Number
                    <input
                      value={roomForm.room_number}
                      onChange={(event) =>
                        setRoomForm({
                          ...roomForm,
                          room_number: event.target.value,
                        })
                      }
                      required
                    />
                  </label>
                  <label>
                    Room Type
                    <input
                      placeholder="Deluxe, Suite..."
                      value={roomForm.room_type}
                      onChange={(event) =>
                        setRoomForm({
                          ...roomForm,
                          room_type: event.target.value,
                        })
                      }
                      required
                    />
                  </label>
                  <label>
                    AC Type
                    <select
                      value={roomForm.ac_type}
                      onChange={(event) =>
                        setRoomForm({
                          ...roomForm,
                          ac_type: event.target.value,
                        })
                      }
                    >
                      <option value="AC">AC</option>
                      <option value="Non-AC">Non-AC</option>
                    </select>
                  </label>
                  <label>
                    Capacity
                    <input
                      type="number"
                      min="1"
                      value={roomForm.capacity}
                      onChange={(event) =>
                        setRoomForm({
                          ...roomForm,
                          capacity: event.target.value,
                        })
                      }
                      required
                    />
                  </label>
                  <label>
                    Maximum Extra Persons
                    <input
                      type="number"
                      min="0"
                      value={roomForm.max_extra_persons}
                      onChange={(event) =>
                        setRoomForm({
                          ...roomForm,
                          max_extra_persons: event.target.value,
                        })
                      }
                      required
                    />
                  </label>
                  <label>
                    Extra Bed Price (per night)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={roomForm.extra_bed_price}
                      onChange={(event) =>
                        setRoomForm({
                          ...roomForm,
                          extra_bed_price: event.target.value,
                        })
                      }
                      required
                    />
                  </label>
                  <label>
                    Price per Night (₹)
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={roomForm.price}
                      onChange={(event) =>
                        setRoomForm({
                          ...roomForm,
                          price: event.target.value,
                        })
                      }
                      required
                    />
                  </label>
                  <label>
                    Price per Hour (₹)
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={roomForm.hourly_price}
                      onChange={(event) =>
                        setRoomForm({
                          ...roomForm,
                          hourly_price: event.target.value,
                        })
                      }
                      required
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={roomLoading}
                >
                  {roomLoading ? "Saving..." : "Save Room"}
                </button>
              </form>
            )}

            <div className="room-management-grid">
              {rooms.map((room) => (
                <article className="managed-room-card panel" key={room.id}>
                  <div className="managed-room-top">
                    <div className="managed-room-icon">▰</div>
                    <span
                      className={`status-badge ${
                        room.is_available
                          ? "status-confirmed"
                          : "status-cancelled"
                      }`}
                    >
                      {room.is_available ? "Available" : "Unavailable"}
                    </span>
                  </div>
                  <h3>Room {room.room_number}</h3>
                  <p>{titleCase(room.room_type)} · {room.ac_type}</p>
                  <div className="managed-room-price">
                    {money(room.price)}
                    <span> / night</span>
                  </div>
                  <div className="room-details-line">
                    <span>♙ {room.capacity} guests</span>
                    <span>Extra beds: {room.max_extra_persons}</span>
                  </div>
                  <div className="room-gallery-management">
                    <strong>Room photos ({(roomImages[room.id] || []).length})</strong>
                    <label className="secondary-button upload-room-label">+ Add photos
                      <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={galleryLoading} onChange={(event) => { uploadRoomImages(room.id, event.target.files); event.target.value = ""; }} />
                    </label>
                    <div className="room-admin-gallery-grid">
                      {(roomImages[room.id] || []).map((image) => (
                        <div className="room-admin-image" key={image.id}>
                          <img src={imageUrl(image.image_url)} alt={`Room ${room.room_number}`} />
                          <div className="room-image-actions">
                            <label title="Replace photo">✎<input type="file" accept="image/jpeg,image/png,image/webp" disabled={galleryLoading} onChange={(event) => { replaceGalleryImage("room", image.id, event.target.files?.[0], room.id); event.target.value = ""; }} /></label>
                            <button type="button" title="Delete photo" onClick={() => deleteGalleryImage("room", image.id, room.id)}>×</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="managed-room-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => handleToggleAvailability(room)}
                    >
                      {room.is_available ? "Mark Unavailable" : "Mark Available"}
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => startEditRoom(room)}
                      title="Edit room"
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      className="icon-button danger-icon"
                      onClick={() => handleDeleteRoom(room.id)}
                      title="Delete room"
                    >
                      ×
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {!rooms.length && !roomsError && (
              <div className="empty-panel">
                <span>▤</span>
                <h3>No rooms added yet</h3>
                <p>Add your first room to start managing your property.</p>
              </div>
            )}

            {editingRoomId !== null && (
              <form className="room-form panel edit-room-form" onSubmit={handleUpdateRoom}>
                <div className="section-heading-row">
                  <h3>Edit Room</h3>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => {
                      setEditingRoomId(null);
                      setEditRoomForm({});
                      setEditRoomMessage("");
                    }}
                  >
                    ×
                  </button>
                </div>

                <div className="form-grid">
                  {[
                      ["room_number", "Room Number", "text"],
                      ["room_type", "Room Type", "text"],
                      ["capacity", "Capacity", "number"],
                      ["max_extra_persons", "Maximum Extra Persons", "number"],
                      ["extra_bed_price", "Extra Bed Price", "number"],
                      ["price", "Price per Night (₹)", "number"],
                      ["hourly_price", "Price per Hour (₹)", "number"],
                    ].map(([key, label, type]) => (
                    <label key={key}>
                      {label}
                      <input
                        type={type}
                        min={type === "number" ? "0" : undefined}
                        step={
                          key === "price" || key === "extra_bed_price"
                            ? "0.01"
                            : undefined
                        }
                        value={editRoomForm[key] ?? ""}
                        onChange={(event) =>
                          setEditRoomForm({
                            ...editRoomForm,
                            [key]: event.target.value,
                          })
                        }
                        required
                      />
                    </label>
                  ))}

                  <label>
                    AC Type
                    <select
                      value={editRoomForm.ac_type || "AC"}
                      onChange={(event) =>
                        setEditRoomForm({
                          ...editRoomForm,
                          ac_type: event.target.value,
                        })
                      }
                    >
                      <option value="AC">AC</option>
                      <option value="Non-AC">Non-AC</option>
                    </select>
                  </label>
                </div>

                <button type="submit" className="primary-button">
                  Save Changes
                </button>
                {editRoomMessage && (
                  <p className="form-message">{editRoomMessage}</p>
                )}
              </form>
            )}
          </section>

          {/* REVIEWS */}
          <section className="management-section" id="reviews-section">
            <div className="section-heading-row">
              <div>
                <p className="section-eyebrow">GUEST FEEDBACK</p>
                <h2>Reviews & Ratings</h2>
                <p className="section-subtitle">
                  See what guests are saying about your hotel.
                </p>
              </div>
              <div className="rating-summary">
                <span className="rating-star">★</span>
                <strong>
                  {averageRating == null
                    ? "—"
                    : Number(averageRating).toFixed(1)}
                </strong>
                <span>{totalReviews} reviews</span>
              </div>
            </div>

            {reviewsError && (
              <div className="alert alert-error">{reviewsError}</div>
            )}

            <div className="reviews-grid">
              {reviews.map((review) => (
                <article className="review-card panel" key={review.id}>
                  <div className="review-card-top">
                    <div className="reviewer-avatar">
                      {(review.user_name || "G")
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                    <div className="reviewer-info">
                      <strong>{review.user_name || "Guest"}</strong>
                      <span>{formatDate(review.created_at)}</span>
                    </div>
                    <span className="review-rating">
                      ★ {review.rating || 0}/5
                    </span>
                  </div>
                  <p>
                    {review.comment || "No comment provided."}
                  </p>
                </article>
              ))}
            </div>

            {!reviews.length && !reviewsError && (
              <div className="empty-panel">
                <span>☆</span>
                <h3>No reviews yet</h3>
                <p>Guest reviews will appear here when available.</p>
              </div>
            )}
          </section>

          <footer className="dashboard-footer">
            <span>© {new Date().getFullYear()} StayEase</span>
            <span>Made for better stays ✦</span>
            <button type="button" onClick={loadDashboard}>
              ↻ Refresh Dashboard
            </button>
          </footer>
        </main>
      </div>
    </div>
  );
}

export default HotelAdminDashboard;