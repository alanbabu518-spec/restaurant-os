import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getHomePath } from "../utils/roleHome.js";
import AuthLayout, {
  Alert,
  Field,
  PasswordField,
  SubmitButton,
} from "../components/AuthLayout.jsx";

const Login = () => {
  const { login, isAuthenticated, loading, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const notice = location.state?.message;

  if (loading) {
    return <div className="auth-root" />;
  }

  if (isAuthenticated) {
    return <Navigate to={getHomePath(user?.role)} replace />;
  }

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const me = await login(formData);
      navigate(getHomePath(me.role), { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "We couldn’t sign you in. Check your details and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to pick up where you left off."
      footer={
        <>
          New to RestaurantOS?{" "}
          <Link to="/register" className="auth-link">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {(notice || error) && (
          <div className="auth-rise" style={{ "--i": 1 }}>
            {error ? (
              <Alert type="error">{error}</Alert>
            ) : (
              <Alert type="success">{notice}</Alert>
            )}
          </div>
        )}

        <div className="auth-rise" style={{ "--i": 2 }}>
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

        <div className="auth-rise" style={{ "--i": 3 }}>
          <PasswordField
            name="password"
            value={formData.password}
            onChange={handleChange}
            placeholder="Your password"
            required
            autoComplete="current-password"
            enterKeyHint="go"
          />
        </div>

        <div className="auth-rise" style={{ "--i": 4 }}>
          <SubmitButton
            submitting={submitting}
            idle="Sign in"
            busy="Signing in…"
          />
        </div>
      </form>
    </AuthLayout>
  );
};

export default Login;
