import { useState } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "./ReviewForm.css";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

function ReviewForm() {
  const { bookingId } = useParams();
  const navigate = useNavigate();

  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submitReview = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");

    if (rating < 1 || rating > 5) {
      setError("Please select a rating from 1 to 5.");
      return;
    }

    if (!comment.trim()) {
      setError("Please write a comment.");
      return;
    }

    try {
      setLoading(true);

      const token =
        localStorage.getItem("access_token");

      if (!token) {
        setError("Please login to submit a review.");
        return;
      }

      const response = await axios.post(
        `${API}/bookings/${bookingId}/review`,
        {
          rating,
          comment: comment.trim(),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setMessage(
        response.data.message ||
          "Review submitted successfully."
      );

      setRating(0);
      setComment("");

      setTimeout(() => {
        navigate("/my-bookings");
      }, 1500);
    } catch (error) {
      setError(
        error.response?.data?.detail ||
          "Unable to submit review."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />

      <main className="review-page">
        <div className="review-card">

          <p className="review-eyebrow">
            SHARE YOUR EXPERIENCE
          </p>

          <h1>
            Write a Review
          </h1>

          <p className="review-subtitle">
            Tell us about your StayEase experience.
          </p>

          {message && (
            <div className="review-success">
              {message}
            </div>
          )}

          {error && (
            <div className="review-error">
              {error}
            </div>
          )}

          <form onSubmit={submitReview}>

            <div className="rating-section">

              <label>
                Your Rating
              </label>

              <div className="stars">

                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    className={
                      star <=
                      (hoverRating || rating)
                        ? "star active"
                        : "star"
                    }
                    onMouseEnter={() =>
                      setHoverRating(star)
                    }
                    onMouseLeave={() =>
                      setHoverRating(0)
                    }
                    onClick={() =>
                      setRating(star)
                    }
                    aria-label={`${star} star`}
                  >
                    ★
                  </button>
                ))}

              </div>

              <p className="rating-text">
                {rating === 0
                  ? "Select your rating"
                  : `${rating} out of 5`}
              </p>

            </div>

            <div className="comment-section">

              <label htmlFor="review-comment">
                Your Review
              </label>

              <textarea
                id="review-comment"
                value={comment}
                onChange={(event) =>
                  setComment(event.target.value)
                }
                placeholder="Share your experience with this hotel..."
                rows="6"
                maxLength="1000"
              />

              <div className="character-count">
                {comment.length}/1000
              </div>

            </div>

            <div className="review-actions">

              <button
                type="button"
                className="review-cancel-btn"
                onClick={() =>
                  navigate("/my-bookings")
                }
              >
                Back
              </button>

              <button
                type="submit"
                className="review-submit-btn"
                disabled={loading}
              >
                {loading
                  ? "Submitting..."
                  : "Submit Review"}
              </button>

            </div>

          </form>

        </div>
      </main>

      <Footer />
    </>
  );
}

export default ReviewForm;