import React from "react";

const DOTS = 8;
const TYPE_FROM = 0.2;
const TYPE_TO = 0.7;
const PRESS_AT = 0.8;

// Decoration only: nothing here can be typed into or submitted.
export default function LoginScreen({ progress, fade }) {
  const typed = Math.round(DOTS * Math.min(1, Math.max(0, (progress - TYPE_FROM) / (TYPE_TO - TYPE_FROM))));
  return (
    <div className={`login ${fade ? "login--fade" : ""}`} aria-hidden="true">
      <div className="login-box">
        <div className="login-title">Welcome to '95 OS</div>
        <div className="login-body">
          <img src="/assets/welcome/computer.png" alt="" className="login-icon" />
          <div className="login-fields">
            <div className="login-hint">Type a user name and password to log on.</div>
            <div className="login-row"><span>User name:</span><div className="login-field">Jack</div></div>
            <div className="login-row">
              <span>Password:</span>
              <div className="login-field">{"●".repeat(typed)}<i className="login-caret" /></div>
            </div>
          </div>
          <div className="login-buttons">
            <div className={`login-button ${progress >= PRESS_AT ? "login-button--down" : ""}`}>OK</div>
            <div className="login-button">Cancel</div>
          </div>
        </div>
      </div>
    </div>
  );
}
