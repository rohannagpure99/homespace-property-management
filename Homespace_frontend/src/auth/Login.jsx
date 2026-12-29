import {House, Play, Pause, Eye, EyeOff} from "lucide-react";

import {request} from "../company/api";
import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./Auth.css";

const API = `${import.meta.env.VITE_API_URL || "http://localhost:8080"}/api`;

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const video = useRef(null);
  const [paused,setPaused]=useState(true);

  // Login user
  async function handleLogin(event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      try {
        await request("password",{email:email.trim(),password});
        navigate("/company",{replace:true});
        return;
      } catch(error) {
        if(error.status===429)throw error;
        // Existing staff accounts still authenticate through Spring.
      }
      const response = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email:email.trim(), password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Invalid email or password.");
      }

      if (!data.token) {
        throw new Error(
          "Login response did not contain an authentication token."
        );
      }

            // Save the login details returned by the backend.
      localStorage.setItem("token", data.token);
      localStorage.setItem("email", data.email || email);

      // The user's role comes from the backend database.
      const userRole = data.role;

      // Store the role for displaying the correct frontend navigation.
      localStorage.setItem("role", userRole || "USER");

        
          // Role-based dashboard redirection
          if (userRole === "SUPER_ADMIN") {
            // Super Admin Dashboard
            navigate("/superadmin", { replace: true });

          } else if (userRole === "MANAGER") {
            // Manager Dashboard
            navigate("/manager", { replace: true });

          } else if (userRole === "AGENT") {
            // Agent Dashboard
            navigate("/agent", { replace: true });

          } else {
            // Normal User Dashboard
            navigate("/dashboard", { replace: true });
          }

      } catch (error) {
        setMessage(error.message || "Unable to connect to the server.");
      } finally {
        setLoading(false);
      }
    }

  // Company administrator recovery
  async function handleResetPassword(event) {
    event.preventDefault();

    setLoading(true);
    try { setMessage((await request("forgot",{email:resetEmail})).message); }
    catch(error){setMessage(error.message);}
    finally {setLoading(false);}
  }

  return (
    <main className="auth-page homespace-login">
      <div className="tour" aria-hidden="true">
        <video ref={video} muted loop playsInline autoPlay poster="/images/login-tour.jpg"
          onPlay={()=>setPaused(false)} onPause={()=>setPaused(true)}>
          <source src="/images/login-tour.mp4" type="video/mp4" media="(min-width:561px) and (prefers-reduced-motion:no-preference)" />
        </video>
      </div>
      <button className="tour-control" type="button" aria-label={paused?"Play property video":"Pause property video"}
        onClick={()=>paused?video.current.play().catch(()=>setPaused(true)):video.current.pause()}>
        {paused?<Play size={18}/>:<Pause size={18}/>}
      </button>
      <div className="auth-card">
        <a href="/" className="login-brand"><House size={24}/> HomeSpace</a>
        {!showReset ? (
          <>
            <h2>Welcome back</h2>

            <p>Use your personal or work email.</p>

            {/* Login form */}
            <form onSubmit={handleLogin}>
              <label htmlFor="email">Email Address</label>

              <input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="username"
                required
              />

              <div className="login-password-heading">
                <label htmlFor="password">Password</label>
            {/* Forgot password */}
            <button
              type="button"
              className="auth-link login-forgot"
              onClick={() => {
                setShowReset(true);
                setMessage("");
                setResetEmail(email);
              }}
            >
              Forgot Password?
            </button>
              </div>

              <div className="password-wrapper">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowPassword((previous) => !previous)
                  }
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  title={
                    showPassword ? "Hide password" : "Show password"
                  }
                >
                  {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
                </button>
              </div>

              <button type="submit" disabled={loading}>
                {loading ? "Signing In..." : "Sign In"}
              </button>
            </form>

          </>
        ) : (
          <>
            {/* Password reset form */}
            <h2>Reset company password</h2>

            <p>Enter your work email to receive a company password reset link.</p>

            <form onSubmit={handleResetPassword}>
              <label htmlFor="resetEmail">Email Address</label>

              <input
                id="resetEmail"
                type="email"
                placeholder="Enter your registered email"
                value={resetEmail}
                onChange={(event) => setResetEmail(event.target.value)}
                autoComplete="email"
                required
              />

              <button type="submit" disabled={loading}>Email reset link</button>
            </form>

            <button
              type="button"
              className="auth-link"
              onClick={() => {
                setShowReset(false);
                setMessage("");
              }}
            >
              Back to Login
            </button>
          </>
        )}

        {/* Error and status messages */}
        {message && (
          <p className="auth-message" role="alert">
            {message}
          </p>
        )}

        {/* Small registration link */}
        {!showReset&&<><p className="auth-signup">
          Don't have an account?{" "}
          <button
            type="button"
            onClick={() => navigate("/register")}
          >
            Sign up
          </button>
        </p>


        <details className="team-links"><summary>Company access</summary><nav className="company-links" aria-label="Company accounts">
          <a href="/company/login">Company sign in</a>
          <a href="/company/register">Register company</a>
        </nav></details></>}
      </div>
    </main>
  );
}
