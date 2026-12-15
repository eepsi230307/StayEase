
import { useEffect, useState } from "react";
import axios from "axios";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./AdminDashboard.css";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function AdminDashboard() {
  const [activeSection, setActiveSection] = useState("hotels");
  const [hotels, setHotels] = useState([]);
  const [archivedHotels, setArchivedHotels] = useState([]);
  const [users, setUsers] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const token = localStorage.getItem("access_token");

  const headers = {
    Authorization: `Bearer ${token}`,
  };

  // HOTEL FORM
  const initialHotelForm = {
    name: "",
    location: "",
    description: "",
    booking_type: "overnight",
  };

  const [hotelForm, setHotelForm] = useState(initialHotelForm);
  const [editingHotel, setEditingHotel] = useState(null);

  // HOTEL ADMIN FORM
  const initialHotelAdminForm = {
    name: "",
    email: "",
    password: "",
    hotel_id: "",
  };

  const [hotelAdminForm, setHotelAdminForm] = useState(
    initialHotelAdminForm
  );

  // ------------------------------
  // MESSAGE HELPERS
  // ------------------------------

  const showMessage = (text) => {
    setMessage(text);
    setError("");
  };

  const showError = (err, fallback) => {
    setError(err.response?.data?.detail || fallback);
    setMessage("");
  };

  // ------------------------------
  // FETCH ACTIVE HOTELS
  // ------------------------------

  const fetchHotels = async () => {
    try {
      const response = await axios.get(`${API}/hotels`);
      setHotels(response.data);
    } catch (err) {
      showError(err, "Unable to load hotels.");
    }
  };

  // ------------------------------
  // FETCH ARCHIVED HOTELS
  // ------------------------------

  const fetchArchivedHotels = async () => {
    try {
      const response = await axios.get(
        `${API}/hotels/admin/archived`,
        { headers }
      );

      setArchivedHotels(response.data);
    } catch (err) {
      showError(err, "Unable to load archived hotels.");
    }
  };

  // ------------------------------
  // RESTORE ARCHIVED HOTEL
  // ------------------------------

  const restoreHotel = async (hotel) => {
    const confirmed = window.confirm(
      `Restore "${hotel.name}"?\n\nThis hotel will become visible to customers again.`
    );

    if (!confirmed) return;

    setLoading(true);

    try {
      await axios.patch(
        `${API}/hotels/admin/${hotel.id}/restore`,
        null,
        { headers }
      );

      showMessage(`${hotel.name} restored successfully.`);

      await fetchHotels();
      await fetchArchivedHotels();
    } catch (err) {
      showError(err, "Unable to restore hotel.");
    } finally {
      setLoading(false);
    }
  };

  // ------------------------------
  // FETCH USERS
  // ------------------------------

  const fetchUsers = async () => {
    try {
      const response = await axios.get(
        `${API}/admin/users`,
        { headers }
      );

      setUsers(response.data);
    } catch (err) {
      showError(err, "Unable to load users.");
    }
  };

  // ------------------------------
  // INITIAL LOAD
  // ------------------------------

  useEffect(() => {
    fetchHotels();
    fetchArchivedHotels();
    fetchUsers();
  }, []);

  // ------------------------------
  // HOTEL CRUD
  // ------------------------------

  const handleHotelSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      if (editingHotel) {
        await axios.patch(
          `${API}/hotels/${editingHotel.id}`,
          hotelForm,
          { headers }
        );

        showMessage("Hotel updated successfully.");
      } else {
        await axios.post(
          `${API}/hotels/`,
          hotelForm,
          { headers }
        );

        showMessage("Hotel added successfully.");
      }

      setHotelForm({ ...initialHotelForm });
      setEditingHotel(null);

      await fetchHotels();
    } catch (err) {
      showError(err, "Unable to save hotel.");
    } finally {
      setLoading(false);
    }
  };

  const startEditHotel = (hotel) => {
    setEditingHotel(hotel);

    setHotelForm({
      name: hotel.name || "",
      location: hotel.location || "",
      description: hotel.description || "",
      booking_type: hotel.booking_type || "overnight",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEditHotel = () => {
    setEditingHotel(null);
    setHotelForm({ ...initialHotelForm });
  };

  // ------------------------------
  // ARCHIVE HOTEL
  // ------------------------------

  const deleteHotel = async (hotel) => {
    const confirmed = window.confirm(
      `Archive "${hotel.name}"?\n\nThe hotel will be hidden from public listings. Its rooms, bookings, payments, reviews, and images will be preserved.\n\nYou can restore it later from Archived Hotels.`
    );

    if (!confirmed) return;

    setLoading(true);

    try {
      await axios.delete(
        `${API}/hotels/${hotel.id}`,
        { headers }
      );

      showMessage("Hotel archived successfully.");

      await fetchHotels();
      await fetchArchivedHotels();
    } catch (err) {
      showError(err, "Unable to archive this hotel.");
    } finally {
      setLoading(false);
    }
  };

  const getBookingTypeLabel = (type) => {
    if (type === "hourly") return "Hourly";
    if (type === "both") return "Hourly & Overnight";
    return "Overnight";
  };

  // ------------------------------
  // CREATE HOTEL ADMIN
  // ------------------------------

  const handleHotelAdminSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      const payload = {
        name: hotelAdminForm.name.trim(),
        email: hotelAdminForm.email.trim(),
        password: hotelAdminForm.password,
        hotel_id: Number(hotelAdminForm.hotel_id),
      };

      await axios.post(
        `${API}/admin/hotel-admins`,
        payload,
        { headers }
      );

      showMessage("Hotel Admin account created successfully.");

      setHotelAdminForm({ ...initialHotelAdminForm });
      await fetchUsers();
    } catch (err) {
      showError(err, "Unable to create Hotel Admin account.");
    } finally {
      setLoading(false);
    }
  };

  // ------------------------------
  // ACTIVATE / DEACTIVATE USER
  // ------------------------------

  const toggleUserStatus = async (user) => {
    if (user.role === "admin") {
      showError(
        {
          response: {
            data: {
              detail: "Website Admin accounts cannot be changed here.",
            },
          },
        },
        ""
      );

      return;
    }

    const nextStatus = !user.is_active;
    const action = nextStatus ? "activate" : "deactivate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${user.name}'s account?`
    );

    if (!confirmed) return;

    try {
      await axios.patch(
        `${API}/admin/users/${user.id}/status`,
        null,
        {
          params: { is_active: nextStatus },
          headers,
        }
      );

      showMessage(
        `${user.name}'s account ${
          nextStatus ? "activated" : "deactivated"
        } successfully.`
      );

      await fetchUsers();
    } catch (err) {
      showError(err, "Unable to update account status.");
    }
  };

  // ------------------------------
  // DELETE USER
  // ------------------------------

  const deleteUser = async (user) => {
    if (user.role === "admin") {
      showError(
        {
          response: {
            data: {
              detail: "Website Admin accounts cannot be deleted here.",
            },
          },
        },
        ""
      );

      return;
    }

    const confirmed = window.confirm(
      `Permanently delete ${user.name} (${user.email})?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      await axios.delete(
        `${API}/admin/users/${user.id}`,
        { headers }
      );

      showMessage("User account deleted successfully.");
      await fetchUsers();
    } catch (err) {
      showError(
        err,
        "Unable to delete this account. It may have bookings or reviews. Try deactivating it instead."
      );
    }
  };

  // ------------------------------
  // RENDER
  // ------------------------------

  return (
    <>
      <Navbar />

      <main className="admin-page">
        <section className="admin-header">
          <div className="admin-eyebrow">
            STAYEASE · PLATFORM MANAGEMENT
          </div>

          <h1>Website Admin Dashboard</h1>

          <p>
            Manage public hotel listings and user accounts.
            Hotel rooms, reservations, and private hotel
            operations remain under each Hotel Admin.
          </p>

          <div className="admin-header-stats">
            <div>
              <span className="stat-number">{hotels.length}</span>
              <span className="stat-label">Hotel listings</span>
            </div>

            <div>
              <span className="stat-number">{users.length}</span>
              <span className="stat-label">User accounts</span>
            </div>

            <div>
              <span className="stat-number">
                {users.filter((user) => user.is_active).length}
              </span>
              <span className="stat-label">Active accounts</span>
            </div>
          </div>
        </section>

        {(message || error) && (
          <div
            className={`admin-message ${error ? "is-error" : ""}`}
            role="status"
          >
            <span>{error || message}</span>

            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => {
                setMessage("");
                setError("");
              }}
            >
              ×
            </button>
          </div>
        )}

        {/* ADMIN NAVIGATION */}

        <nav className="admin-tabs">
          <button
            className={activeSection === "hotels" ? "active" : ""}
            onClick={() => setActiveSection("hotels")}
          >
            <span>⌂</span> Hotels
            <span className="tab-count">{hotels.length}</span>
          </button>

          <button
            className={activeSection === "users" ? "active" : ""}
            onClick={() => setActiveSection("users")}
          >
            <span>♙</span> Users
            <span className="tab-count">{users.length}</span>
          </button>

          <button
            className={activeSection === "archived" ? "active" : ""}
            onClick={() => setActiveSection("archived")}
          >
            <span>↺</span> Archived Hotels
            <span className="tab-count">
              {archivedHotels.length}
            </span>
          </button>
        </nav>

        {/* ------------------------------ */}
        {/* HOTELS SECTION */}
        {/* ------------------------------ */}

        {activeSection === "hotels" && (
          <section className="admin-section">
            <div className="admin-form-card">
              <div className="card-kicker">
                LISTING MANAGEMENT
              </div>

              <h2>
                {editingHotel ? "Edit Hotel" : "Add a Hotel"}
              </h2>

              <p className="card-description">
                Manage the public information customers see
                when browsing StayEase.
              </p>

              <form onSubmit={handleHotelSubmit}>
                <label htmlFor="hotel-name">Hotel name</label>

                <input
                  id="hotel-name"
                  type="text"
                  placeholder="e.g. The Grand Stay"
                  value={hotelForm.name}
                  onChange={(event) =>
                    setHotelForm({
                      ...hotelForm,
                      name: event.target.value,
                    })
                  }
                  required
                />

                <label htmlFor="hotel-location">Location</label>

                <input
                  id="hotel-location"
                  type="text"
                  placeholder="City or area"
                  value={hotelForm.location}
                  onChange={(event) =>
                    setHotelForm({
                      ...hotelForm,
                      location: event.target.value,
                    })
                  }
                  required
                />

                <label htmlFor="hotel-description">
                  Description
                </label>

                <textarea
                  id="hotel-description"
                  placeholder="A short description of the property"
                  value={hotelForm.description}
                  onChange={(event) =>
                    setHotelForm({
                      ...hotelForm,
                      description: event.target.value,
                    })
                  }
                />

                <label htmlFor="hotel-booking-type">
                  Booking options
                </label>

                <select
                  id="hotel-booking-type"
                  value={hotelForm.booking_type}
                  onChange={(event) =>
                    setHotelForm({
                      ...hotelForm,
                      booking_type: event.target.value,
                    })
                  }
                  required
                >
                  <option value="overnight">
                    Overnight only
                  </option>

                  <option value="hourly">
                    Hourly only
                  </option>

                  <option value="both">
                    Hourly and overnight
                  </option>
                </select>

                <button type="submit" disabled={loading}>
                  {loading
                    ? "Please wait..."
                    : editingHotel
                      ? "Save Hotel Changes"
                      : "＋ Add Hotel"}
                </button>

                {editingHotel && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={cancelEditHotel}
                  >
                    Cancel editing
                  </button>
                )}
              </form>
            </div>

            <div className="admin-list">
              <div className="list-heading">
                <div>
                  <div className="card-kicker">
                    PUBLIC DIRECTORY
                  </div>

                  <h2>Hotel Listings</h2>
                </div>

                <span className="section-count">
                  {hotels.length} total
                </span>
              </div>

              {hotels.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-icon">⌂</span>
                  <h3>No hotels yet</h3>
                  <p>Add your first hotel using the form.</p>
                </div>
              ) : (
                hotels.map((hotel) => (
                  <article className="admin-item" key={hotel.id}>
                    <div className="hotel-avatar">H</div>

                    <div className="item-content">
                      <div className="item-title-row">
                        <h3>{hotel.name}</h3>

                        <span className="status-badge status-public">
                          Public listing
                        </span>
                      </div>

                      <p>
                        <strong>Location:</strong>{" "}
                        {hotel.location}
                      </p>

                      {hotel.description && (
                        <p>{hotel.description}</p>
                      )}

                      <div className="item-meta">
                        <span>
                          {getBookingTypeLabel(hotel.booking_type)}
                        </span>

                        <span>Hotel ID: {hotel.id}</span>
                      </div>
                    </div>

                    <div className="admin-actions">
                      <button
                        onClick={() => startEditHotel(hotel)}
                      >
                        Edit
                      </button>

                      <button
                        className="delete-btn"
                        onClick={() => deleteHotel(hotel)}
                        disabled={loading}
                      >
                        Archive
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        )}

        {/* ------------------------------ */}
        {/* ARCHIVED HOTELS SECTION */}
        {/* ------------------------------ */}

        {activeSection === "archived" && (
          <section className="admin-section">
            <div className="admin-list">
              <div className="list-heading">
                <div>
                  <div className="card-kicker">
                    HOTEL RESTORATION
                  </div>

                  <h2>Archived Hotels</h2>
                </div>

                <span className="section-count">
                  {archivedHotels.length} archived
                </span>
              </div>

              {archivedHotels.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-icon">↺</span>

                  <h3>No archived hotels</h3>

                  <p>
                    Archived hotels will appear here.
                  </p>
                </div>
              ) : (
                archivedHotels.map((hotel) => (
                  <article className="admin-item" key={hotel.id}>
                    <div className="hotel-avatar">H</div>

                    <div className="item-content">
                      <div className="item-title-row">
                        <h3>{hotel.name}</h3>

                        <span className="status-badge status-inactive">
                          Archived
                        </span>
                      </div>

                      <p>
                        <strong>Location:</strong>{" "}
                        {hotel.location}
                      </p>

                      {hotel.description && (
                        <p>{hotel.description}</p>
                      )}

                      <div className="item-meta">
                        <span>
                          {getBookingTypeLabel(hotel.booking_type)}
                        </span>

                        <span>Hotel ID: {hotel.id}</span>
                      </div>
                    </div>

                    <div className="admin-actions">
                      <button
                        className="activate-btn"
                        onClick={() => restoreHotel(hotel)}
                        disabled={loading}
                      >
                        {loading ? "Please wait..." : "Restore"}
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        )}

        {/* ------------------------------ */}
        {/* USERS SECTION */}
        {/* ------------------------------ */}

        {activeSection === "users" && (
          <section className="users-layout">
            <div className="admin-form-card hotel-admin-card">
              <div className="card-kicker">
                HOTEL ACCESS
              </div>

              <h2>Create Hotel Admin</h2>

              <p className="card-description">
                Create a hotel manager account and assign it
                to one of your listed hotels.
              </p>

              <form onSubmit={handleHotelAdminSubmit}>
                <label htmlFor="hotel-admin-name">
                  Full name
                </label>

                <input
                  id="hotel-admin-name"
                  type="text"
                  placeholder="Hotel Admin name"
                  value={hotelAdminForm.name}
                  onChange={(event) =>
                    setHotelAdminForm({
                      ...hotelAdminForm,
                      name: event.target.value,
                    })
                  }
                  required
                />

                <label htmlFor="hotel-admin-email">
                  Email address
                </label>

                <input
                  id="hotel-admin-email"
                  type="email"
                  placeholder="manager@example.com"
                  value={hotelAdminForm.email}
                  onChange={(event) =>
                    setHotelAdminForm({
                      ...hotelAdminForm,
                      email: event.target.value,
                    })
                  }
                  required
                />

                <label htmlFor="hotel-admin-password">
                  Temporary password
                </label>

                <input
                  id="hotel-admin-password"
                  type="password"
                  minLength="8"
                  placeholder="At least 8 characters"
                  value={hotelAdminForm.password}
                  onChange={(event) =>
                    setHotelAdminForm({
                      ...hotelAdminForm,
                      password: event.target.value,
                    })
                  }
                  required
                />

                <label htmlFor="hotel-admin-hotel">
                  Assign hotel
                </label>

                <select
                  id="hotel-admin-hotel"
                  value={hotelAdminForm.hotel_id}
                  onChange={(event) =>
                    setHotelAdminForm({
                      ...hotelAdminForm,
                      hotel_id: event.target.value,
                    })
                  }
                  required
                >
                  <option value="">Select a hotel</option>

                  {hotels.map((hotel) => (
                    <option key={hotel.id} value={hotel.id}>
                      {hotel.name} — {hotel.location}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  disabled={loading || hotels.length === 0}
                >
                  {loading
                    ? "Creating account..."
                    : "＋ Create Hotel Admin"}
                </button>

                {hotels.length === 0 && (
                  <p className="form-hint">
                    Add a hotel listing before creating its admin.
                  </p>
                )}
              </form>
            </div>

            <div className="admin-list users-list">
              <div className="list-heading">
                <div>
                  <div className="card-kicker">
                    ACCOUNT DIRECTORY
                  </div>

                  <h2>Registered Users</h2>
                </div>

                <span className="section-count">
                  {users.length} total
                </span>
              </div>

              <div className="user-summary">
                <div>
                  <span className="summary-dot active-dot" />

                  <strong>
                    {users.filter((user) => user.is_active).length}
                  </strong>

                  <span>Active</span>
                </div>

                <div>
                  <span className="summary-dot inactive-dot" />

                  <strong>
                    {users.filter((user) => !user.is_active).length}
                  </strong>

                  <span>Inactive</span>
                </div>
              </div>

              {users.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-icon">♙</span>

                  <h3>No user accounts found</h3>

                  <p>
                    Registered accounts will appear here.
                  </p>
                </div>
              ) : (
                users.map((user) => {
                  const isWebsiteAdmin = user.role === "admin";
                  const isHotelAdmin = user.role === "hotel_admin";

                  const assignedHotel = hotels.find(
                    (hotel) => hotel.id === user.hotel_id
                  );

                  return (
                    <article
                      className="admin-item user-item"
                      key={user.id}
                    >
                      <div
                        className={`user-avatar ${
                          isWebsiteAdmin
                            ? "avatar-admin"
                            : isHotelAdmin
                              ? "avatar-hotel"
                              : "avatar-customer"
                        }`}
                      >
                        {(user.name || "U")
                          .trim()
                          .charAt(0)
                          .toUpperCase()}
                      </div>

                      <div className="item-content">
                        <div className="item-title-row">
                          <h3>{user.name}</h3>

                          <span
                            className={`status-badge ${
                              user.is_active
                                ? "status-active"
                                : "status-inactive"
                            }`}
                          >
                            {user.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>

                        <p>{user.email}</p>

                        <div className="item-meta">
                          <span className="role-badge">
                            {user.role === "admin"
                              ? "Website Admin"
                              : user.role === "hotel_admin"
                                ? "Hotel Admin"
                                : "Customer"}
                          </span>

                          <span>User ID: {user.id}</span>
                        </div>

                        {isHotelAdmin && (
                          <p className="assigned-hotel">
                            <strong>Assigned hotel:</strong>{" "}
                            {assignedHotel?.name ||
                              (user.hotel_id
                                ? `Hotel ID ${user.hotel_id}`
                                : "Not assigned")}
                          </p>
                        )}
                      </div>

                      {!isWebsiteAdmin && (
                        <div className="admin-actions user-actions">
                          <button
                            className={
                              user.is_active
                                ? "deactivate-btn"
                                : "activate-btn"
                            }
                            onClick={() => toggleUserStatus(user)}
                          >
                            {user.is_active
                              ? "Deactivate"
                              : "Activate"}
                          </button>

                          <button
                            className="delete-btn"
                            onClick={() => deleteUser(user)}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })
              )}

              <div className="privacy-note">
                <span>✦</span>

                <p>
                  Account management only. Room inventories,
                  reservations, and guest booking details are
                  managed by the relevant Hotel Admin.
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </>
  );
}

export default AdminDashboard;
