import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./Review.css";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

function RatingPicker({ label, value, onChange }) {
  return <fieldset className="rating-picker"><legend>{label}</legend><div className="rating-stars" role="radiogroup" aria-label={label}>{[1,2,3,4,5].map((star) => <button type="button" key={star} className={star <= value ? "selected" : ""} aria-label={`${star} star${star > 1 ? "s" : ""}`} aria-pressed={value === star} onClick={() => onChange(star)}>★</button>)}</div><small>{value} out of 5</small></fieldset>;
}

export default function Review() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [hotelRating, setHotelRating] = useState(5);
  const [hotelComment, setHotelComment] = useState("");
  const [siteRating, setSiteRating] = useState(5);
  const [siteComment, setSiteComment] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const token = localStorage.getItem("access_token");
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const results = await Promise.allSettled([
        axios.post(`${API}/bookings/${bookingId}/review`, { rating: hotelRating, comment: hotelComment.trim() }, config),
        axios.post(`${API}/bookings/${bookingId}/website-review`, { rating: siteRating, comment: siteComment.trim() || null }, config),
      ]);
      const completed = results.filter((result) => result.status === "fulfilled").length;
      if (completed === 2) {
        setMessage("Thank you! Your hotel and StayEase reviews have been submitted.");
      } else if (completed === 1) {
        const failed = results.find((result) => result.status === "rejected");
        setMessage(`One review was saved. The other could not be saved: ${failed.reason?.response?.data?.detail || "please retry"}.`);
      } else {
        setMessage(results[0].reason?.response?.data?.detail || results[1].reason?.response?.data?.detail || "Could not submit reviews.");
      }
    } catch (error) {
      setMessage(error.response?.data?.detail || "Could not submit your review. If one review was already saved, check My Bookings before retrying.");
    } finally { setBusy(false); }
  };

  return <><Navbar /><main className="review-page"><section className="review-card"><h1>Share Your Experience</h1><p>Your stay is complete. Tell us what you thought.</p><form onSubmit={submit}>
    <RatingPicker label="Rate the hotel" value={hotelRating} onChange={setHotelRating} />
    <label className="review-label">Your hotel review<textarea value={hotelComment} onChange={(e) => setHotelComment(e.target.value)} minLength={1} maxLength={3000} required placeholder="How was the room, staff, cleanliness and overall stay?" /></label>
    <hr />
    <RatingPicker label="Rate the StayEase website" value={siteRating} onChange={setSiteRating} />
    <label className="review-label">Website feedback (optional)<textarea value={siteComment} onChange={(e) => setSiteComment(e.target.value)} maxLength={3000} placeholder="Was it easy to search, book and manage your stay?" /></label>
    <p className="review-note">Reviews are accepted only for your own confirmed booking after checkout. Each booking can be reviewed once.</p>
    <button type="submit" disabled={busy}>{busy ? "Submitting..." : "Submit Reviews"}</button>
    {message && <p role="status" className="review-message">{message}</p>}
    <button type="button" className="review-secondary" onClick={() => navigate("/my-bookings")}>Back to My Bookings</button>
  </form></section></main><Footer /></>;
}
