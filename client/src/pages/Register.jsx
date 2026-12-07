import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api.js";
import AuthLayout, {
  Alert,
  Field,
  PasswordField,
  SubmitButton,
} from "../components/AuthLayout.jsx";

const STRENGTH_LABELS = ["", "Weak", "Fair", "Good", "Strong"];

// Display-only hint. The real rule (min 8) is still enforced by the input and backend.
const getStrength = (pw) => {
  if (!pw) return 0;
  if (pw.length < 8) return 1;
  let score = 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score++;
  return Math.min(score, 4);
};

const Register = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    restaurantName: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const strength = getStrength(formData.password);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await api.post("/auth/register", formData);
      navigate("/login", {
        state: { message: "Your account is ready. Sign in to get started." },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "We couldn’t create your account. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up your restaurant in a minute. You can add your team later."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="auth-link">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="auth-rise" style={{ "--i": 1 }}>
            <Alert type="error">{error}</Alert>
          </div>
        )}

        <div className="auth-rise" style={{ "--i": 1 }}>
          <Field
            id="restaurantName"
            label="Restaurant name"
            icon="store"
            type="text"
            name="restaurantName"
            value={formData.restaurantName}
            onChange={handleChange}
            placeholder="e.g. The Spice Garden"
            required
            autoComplete="organization"
            enterKeyHint="next"
          />
        </div>

        <div className="auth-rise" style={{ "--i": 2 }}>
          <Field
            id="name"
            label="Your name"
            icon="user"
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Full name"
            required
            autoComplete="name"
            enterKeyHint="next"
          />
        </div>

        <div className="auth-rise" style={{ "--i": 3 }}>
          <Field
            id="email"
            label="Email address"
            icon="mail"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="you@restaurant.com"
            required
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
          />
        </div>

        <div className="auth-rise" style={{ "--i": 4 }}>
          <PasswordField
            name="password"
            value={formData.password}
            onChange={handleChange}
            placeholder="At least 8 characters"
            required
            minLength={8}
            autoComplete="new-password"
            enterKeyHint="go"
          />

          {formData.password && (
            <div aria-live="polite">
              <div
                className="auth-meter"
                data-level={strength}
                aria-hidden="true"
              >
                <span />
                <span />
                <span />
                <span />
              </div>
              <p className="mt-1.5 text-xs" style={{ color: "#78716c" }}>
                {STRENGTH_LABELS[strength]} password
              </p>
            </div>
          )}
        </div>

        <div className="auth-rise" style={{ "--i": 5 }}>
          <SubmitButton
            submitting={submitting}
            idle="Create account"
            busy="Creating your account…"
          />
        </div>
      </form>
    </AuthLayout>
  );
};

export default Register;
