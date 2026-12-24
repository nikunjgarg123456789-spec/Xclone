import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { apiRequest, getInitials } from "../utils/posts";

const AVAILABLE_INTERESTS = [
  "Technology",
  "Programming",
  "AI",
  "Sports",
  "Music",
  "Gaming",
  "Education",
  "Business",
];

function Onboarding() {
  const navigate = useNavigate();

  const userId = localStorage.getItem("xcloneUserId");

  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState([]);
  const [following, setFollowing] = useState([]);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Visitors who are not logged in cannot use the wizard.
  useEffect(() => {
    if (!userId) {
      navigate("/auth", { replace: true });
    }
  }, [userId, navigate]);

  // Suggested accounts come from the database.
  useEffect(() => {
    if (!userId) return;

    apiRequest("/users/suggested", { userId })
      .then((data) => setSuggestedUsers(data.users || []))
      .catch((loadError) => console.error("Suggestions error:", loadError));
  }, [userId]);

  const toggleInterest = (interest) => {
    setInterests((previous) =>
      previous.includes(interest)
        ? previous.filter((item) => item !== interest)
        : [...previous, interest],
    );
  };

  const toggleFollow = (username) => {
    setFollowing((previous) =>
      previous.includes(username)
        ? previous.filter((item) => item !== username)
        : [...previous, username],
    );
  };

  const handleFinish = async () => {
    if (!userId) {
      setError("Please log in again.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      await apiRequest("/users/onboarding", {
        method: "PUT",
        userId,
        body: { bio: bio.trim(), interests, following },
      });

      navigate("/", { replace: true });
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="onboarding-page">
      <div className="onboarding-container">
        <h1>Welcome to X!</h1>
        <p>Let's personalize your experience.</p>

        <section>
          <h3>1. Tell us about yourself</h3>

          <textarea
            placeholder="Write a short bio..."
            maxLength={160}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
          />

          <small>{bio.length}/160</small>
        </section>

        <section>
          <h3>2. Choose your interests</h3>

          <div className="interest-list">
            {AVAILABLE_INTERESTS.map((interest) => (
              <button
                type="button"
                key={interest}
                className={interests.includes(interest) ? "selected" : ""}
                onClick={() => toggleInterest(interest)}
              >
                {interest}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3>3. Who to follow</h3>

          {suggestedUsers.length === 0 && (
            <small>No suggestions available right now.</small>
          )}

          {suggestedUsers.map((user) => (
            <div className="onboarding-user" key={user._id}>
              <div>
                <strong>{user.name || getInitials(user.username)}</strong>
                <small>{user.handle}</small>
              </div>

              <button
                type="button"
                className={following.includes(user.username) ? "selected" : ""}
                onClick={() => toggleFollow(user.username)}
              >
                {following.includes(user.username) ? "Following" : "Follow"}
              </button>
            </div>
          ))}
        </section>

        {error && <p className="error-message">{error}</p>}

        <button
          type="button"
          className="finish-onboarding"
          onClick={handleFinish}
          disabled={saving}
        >
          {saving ? "Saving..." : "Finish"}
        </button>
      </div>
    </div>
  );
}

export default Onboarding;
