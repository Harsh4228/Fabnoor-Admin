import React, { useEffect, useState, useRef, useCallback, lazy, Suspense } from "react";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { io } from "socket.io-client";
import { backendUrl } from "./constants";

import Login from "./components/Login";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import ScrollToTop from "./components/ScrollToTop";

// Each page is downloaded when first opened
const Add = lazy(() => import("./pages/Add"));
const List = lazy(() => import("./pages/List"));
const Orders = lazy(() => import("./pages/Order"));
const Users = lazy(() => import("./pages/Users"));
const ReelsAdmin = lazy(() => import("./pages/ReelsAdmin"));
const GlobalDiscount = lazy(() => import("./pages/GlobalDiscount"));
const Category = lazy(() => import("./pages/Category"));
const HeroImages = lazy(() => import("./pages/HeroImages"));
const PageImages = lazy(() => import("./pages/PageImages"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Reports = lazy(() => import("./pages/Reports"));
const SignupRequests = lazy(() => import("./pages/SignupRequests"));
const WhatsAppBroadcast = lazy(() => import("./pages/WhatsAppBroadcast"));
const WhatsAppChat = lazy(() => import("./pages/WhatsAppChat"));
const Trash = lazy(() => import("./pages/Trash"));

const WA_GREEN = "#22c55e";

const WAToast = ({ name, mobile, body, onClick }) => (
  <div className="flex items-start gap-3 cursor-pointer" onClick={onClick}>
    <div
      style={{ background: WA_GREEN }}
      className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold"
    >
      WA
    </div>
    <div className="min-w-0">
      <p className="font-bold text-slate-800 text-sm leading-tight">
        {name || mobile}
      </p>
      {name && <p className="text-[11px] text-slate-400 font-mono">{mobile}</p>}
      <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{body || "New message"}</p>
      <p className="text-[10px] text-green-600 font-semibold mt-1">Click to open chat →</p>
    </div>
  </div>
);

const AppInner = ({ token, setToken }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [waUnread, setWaUnread] = useState(0);
  const pathnameRef = useRef(location.pathname);

  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  // Auto-logout when JWT expires (proactive — no API call needed)
  useEffect(() => {
    if (!token) return;
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      const timeLeft = payload.exp * 1000 - Date.now();
      if (timeLeft <= 0) { setToken(""); return; }
      const timer = setTimeout(() => setToken(""), timeLeft);
      return () => clearTimeout(timer);
    } catch {
      setToken("");
    }
  }, [token, setToken]);

  // Intercept any 401 response from any fetch call across all pages
  useEffect(() => {
    if (!token) return;
    const original = window.fetch;
    window.fetch = async (...args) => {
      const res = await original(...args);
      if (res.status === 401) setToken("");
      return res;
    };
    return () => { window.fetch = original; };
  }, [token, setToken]);

  // Reset unread badge when on the chat page
  useEffect(() => {
    if (location.pathname === "/whatsapp-chat") {
      setWaUnread(0);
    }
  }, [location.pathname]);

  // Fetch (and re-fetch) total unread count from existing conversations
  const fetchUnread = useCallback(() => {
    if (!token) return;
    fetch(`${backendUrl}/api/whatsapp/conversations`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          const total = data.conversations.reduce(
            (sum, c) => sum + (c.unreadCount || 0),
            0
          );
          setWaUnread(total);
        }
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    fetchUnread();
  }, [fetchUnread]);

  // Global socket — always-on, shows toast + badge on any page
  useEffect(() => {
    if (!token) return;
    const socket = io(backendUrl, { transports: ["websocket", "polling"], auth: { token } });

    // Resync on every (re)connect so a push missed while disconnected
    // (server restarts, free-tier sleep/wake, etc.) isn't lost forever.
    socket.on("connect", fetchUnread);

    socket.on("whatsapp:new-message", ({ message, mobile, unreadCount }) => {
      if (message?.direction !== "in") return;

      // Increment badge only when not on the chat page
      if (pathnameRef.current !== "/whatsapp-chat") {
        setWaUnread((prev) => prev + 1);
      }

      // Always show toast
      toast(
        <WAToast
          name={message?.senderName || ""}
          mobile={mobile}
          body={message?.body}
          onClick={() => navigate("/whatsapp-chat")}
        />,
        {
          autoClose: 7000,
          icon: false,
          style: { borderLeft: `4px solid ${WA_GREEN}`, padding: "10px" },
        }
      );
    });

    // Safety-net poll in case a socket push is ever missed entirely.
    const pollId = setInterval(fetchUnread, 30000);

    return () => {
      socket.disconnect();
      clearInterval(pollId);
    };
  }, [token, navigate, fetchUnread]);

  return (
    <div className="bg-slate-50 min-h-screen">
      <ScrollToTop />
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar />
      {token === "" ? (
        <Login setToken={setToken} />
      ) : (
        <div className="flex h-screen overflow-hidden">
          <div className="flex-shrink-0">
            <Sidebar waUnread={waUnread} />
          </div>

          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <Navbar setToken={setToken} />

            <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6 lg:p-8">
              <div className="max-w-[1600px] mx-auto">
                <Suspense fallback={<div className="min-h-[60vh]" />}>
                <Routes>
                  <Route path="/" element={<Dashboard token={token} />} />
                  <Route path="/dashboard" element={<Dashboard token={token} />} />
                  <Route path="/add" element={<Add token={token} />} />
                  <Route path="/list" element={<List token={token} />} />
                  <Route path="/orders" element={<Orders token={token} />} />
                  <Route path="/users" element={<Users token={token} />} />
                  <Route path="/signup-requests" element={<SignupRequests token={token} />} />
                  <Route path="/reels" element={<ReelsAdmin token={token} />} />
                  <Route path="/discount" element={<GlobalDiscount token={token} />} />
                  <Route path="/category" element={<Category token={token} />} />
                  <Route path="/hero" element={<HeroImages token={token} />} />
                  <Route path="/page-images" element={<PageImages token={token} />} />
                  <Route path="/reports" element={<Reports token={token} />} />
                  <Route path="/whatsapp" element={<WhatsAppBroadcast token={token} />} />
                  <Route path="/whatsapp-chat" element={<WhatsAppChat token={token} />} />
                  <Route path="/trash" element={<Trash token={token} />} />
                  <Route path="*" element={<Dashboard token={token} />} />
                </Routes>
                </Suspense>
              </div>
            </main>
          </div>
        </div>
      )}
    </div>
  );
};

const App = () => {
  const [token, setToken] = useState(
    localStorage.getItem("token") ? localStorage.getItem("token") : ""
  );

  useEffect(() => {
    localStorage.setItem("token", token);
  }, [token]);

  return <AppInner token={token} setToken={setToken} />;
};

export default App;
