
const API = "https://route-posts.routemisr.com";
const app = document.getElementById("app");

let token = localStorage.getItem("token");
let currentUser = null;
let posts = [];
let currentPost = null;

// ================= API REQUEST =================

async function request(endpoint, method = "GET", body = null) {
  const headers = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const options = { method, headers };

  if (body) {
    options.body =
      body instanceof FormData ? body : JSON.stringify(body);
  }

  const response = await fetch(API + endpoint, options);
  const result = await response.json();

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message || result.errors?.join(", ") || "Something went wrong"
    );
  }

  return result;
}

// ================= HELPERS =================

function toast(message) {
  const box = document.getElementById("toast");
  box.textContent = message;
  box.style.display = "block";

  setTimeout(() => {
    box.style.display = "none";
  }, 3000);
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function getData(result) {
  return result?.data || {};
}

function getUserName(user) {
  return user?.name ||
    user?.username ||
    user?.firstName ||
    "User";
}

function getPostId(post) {
  return post?._id || post?.id;
}

function getPostText(post) {
  return post?.body || post?.content || "";
}

function getPostImage(post) {
  return post?.image || post?.imageUrl || "";
}

function updateNav() {
  const nav = document.getElementById("navLinks");

  if (token) {
    nav.innerHTML = `
      <a onclick="showPage('home')">Home</a>
      <a onclick="showPage('profile')">Profile</a>
      <a onclick="showPage('password')">Password</a>
      <a onclick="logout()">Logout</a>
    `;
  } else {
    nav.innerHTML = `
      <a onclick="showPage('login')">Login</a>
      <a onclick="showPage('signup')">Sign Up</a>
    `;
  }
}

// ================= AUTH =================

async function signup(event) {
  event.preventDefault();

  const form = event.target;

  const body = {
    name: form.name.value.trim(),
    email: form.email.value.trim(),
    password: form.password.value,
    rePassword: form.rePassword.value
  };

  try {
    const result = await request("/users/signup", "POST", body);

    token = result.data.token;
    localStorage.setItem("token", token);

    toast("Account created successfully");
    await loadProfile();
    showPage("home");
  } catch (error) {
    toast(error.message);
  }
}

async function login(event) {
  event.preventDefault();

  const form = event.target;

  const body = {
    login: form.login.value.trim(),
    password: form.password.value
  };

  try {
    const result = await request("/users/signin", "POST", body);

    token = result.data.token;
    localStorage.setItem("token", token);

    toast("Login successful");
    await loadProfile();
    showPage("home");
  } catch (error) {
    toast(error.message);
  }
}

function logout() {
  token = null;
  currentUser = null;
  localStorage.removeItem("token");

  updateNav();
  showPage("login");
  toast("Logged out");
}

// ================= PROFILE =================

async function loadProfile() {
  const result = await request("/users/profile-data");

  const data = getData(result);

  currentUser = data.user || data;
  return currentUser;
}

// ================= HOME =================

async function loadPosts() {
  const result = await request("/posts");

  const data = getData(result);

  posts = Array.isArray(data.posts)
    ? data.posts
    : Array.isArray(data)
      ? data
      : [];

  renderPosts();
}

async function renderPosts() {
  app.innerHTML = `
    <div class="card">
      <h2>What's on your mind?</h2>

      <form onsubmit="createPost(event)">
        <textarea name="body" placeholder="Write your post..." required></textarea>
        <input name="image" placeholder="Image URL (optional)">
        <button type="submit">Publish Post</button>
      </form>
    </div>

    <div id="postsContainer">
      ${posts.map(post => {
        const id = getPostId(post);
        const author = post.user || post.author || {};
        const image = getPostImage(post);

        return `
          <article class="post">
            <div class="post-header">
              <span class="post-author">
                ${escapeHTML(getUserName(author))}
              </span>

              <button onclick="showPost('${id}')">
                Details
              </button>
            </div>

            <p>${escapeHTML(getPostText(post))}</p>

            ${image ? `
              <img class="post-image"
                src="${escapeHTML(image)}"
                alt="Post image">
            ` : ""}

            <div class="post-actions">
              <button onclick="showPost('${id}')">
                Comments
              </button>

              <button class="secondary"
                onclick="editPost('${id}')">
                Edit
              </button>

              <button class="danger"
                onclick="deletePost('${id}')">
                Delete
              </button>
            </div>
          </article>
        `;
      }).join("")}
    </div>
  `;
}

// ================= CREATE POST =================

async function createPost(event) {
  event.preventDefault();

  const form = event.target;

  const body = {
    body: form.body.value.trim()
  };

  if (form.image.value.trim()) {
    body.image = form.image.value.trim();
  }

  try {
    await request("/posts", "POST", body);

    toast("Post created");
    await loadPosts();
  } catch (error) {
    toast(error.message);
  }
}

// ================= UPDATE POST =================

async function editPost(id) {
  const post = posts.find(item => String(getPostId(item)) === String(id));

  if (!post) return;

  const newText = prompt("Edit your post:", getPostText(post));

  if (newText === null || !newText.trim()) return;

  try {
    await request(`/posts/${id}`, "PUT", {
      body: newText.trim()
    });

    toast("Post updated");
    await loadPosts();
  } catch (error) {
    toast(error.message);
  }
}

// ================= DELETE POST =================

async function deletePost(id) {
  if (!confirm("Are you sure you want to delete this post?")) return;

  try {
    await request(`/posts/${id}`, "DELETE");

    toast("Post deleted");
    await loadPosts();
  } catch (error) {
    toast(error.message);
  }
}

// ================= POST DETAILS =================

async function showPost(id) {
  app.innerHTML = `<div class="loader">Loading post...</div>`;

  try {
    const [postResult, commentsResult] = await Promise.all([
      request("/posts"),
      request(`/posts/${id}/comments`)
    ]);

    const allPosts = getData(postResult).posts || [];
    currentPost = allPosts.find(p =>
      String(getPostId(p)) === String(id)
    );

    if (!currentPost) {
      throw new Error("Post not found");
    }

    const commentsData = getData(commentsResult);
    const comments = commentsData.comments || [];

    const image = getPostImage(currentPost);

    app.innerHTML = `
      <button class="secondary" onclick="showPage('home')">
        Back to Home
      </button>

      <div class="post">
        <h3>${escapeHTML(getUserName(
          currentPost.user || currentPost.author
        ))}</h3>

        <p>${escapeHTML(getPostText(currentPost))}</p>

        ${image ? `
          <img class="post-image" src="${escapeHTML(image)}">
        ` : ""}
      </div>

      <div class="card">
        <h2>Comments</h2>

        <form onsubmit="createComment(event, '${id}')">
          <textarea name="content"
            placeholder="Write a comment..."
            required></textarea>
          <button type="submit">Add Comment</button>
        </form>

        <div id="commentsContainer">
          ${comments.map(comment => renderComment(comment, id)).join("")}
        </div>
      </div>
    `;
  } catch (error) {
    app.innerHTML = `
      <div class="card">
        ${escapeHTML(error.message)}
        <button onclick="showPage('home')">Back</button>
      </div>
    `;
  }
}

function renderComment(comment, postId) {
  const id = comment._id || comment.id;
  const author = comment.commentCreator || comment.user || comment.author || {};

  return `
    <div class="comment">
      <strong>${escapeHTML(getUserName(author))}</strong>
      <p>${escapeHTML(comment.content || comment.body || "")}</p>

      <button class="secondary"
        onclick="editComment('${postId}', '${id}')">
        Edit
      </button>

      <button class="danger"
        onclick="deleteComment('${postId}', '${id}')">
        Delete
      </button>
    </div>
  `;
}

// ================= COMMENTS CRUD =================

async function createComment(event, postId) {
  event.preventDefault();

  const content = event.target.content.value.trim();

  try {
    await request(`/posts/${postId}/comments`, "POST", {
      content
    });

    toast("Comment added");
    await showPost(postId);
  } catch (error) {
    toast(error.message);
  }
}

async function editComment(postId, commentId) {
  const newText = prompt("Write the new comment:");

  if (!newText || !newText.trim()) return;

  try {
    await request(
      `/posts/${postId}/comments/${commentId}`,
      "PUT",
      { content: newText.trim() }
    );

    toast("Comment updated");
    await showPost(postId);
  } catch (error) {
    toast(error.message);
  }
}

async function deleteComment(postId, commentId) {
  if (!confirm("Delete this comment?")) return;

  try {
    await request(
      `/posts/${postId}/comments/${commentId}`,
      "DELETE"
    );

    toast("Comment deleted");
    await showPost(postId);
  } catch (error) {
    toast(error.message);
  }
}

// ================= PROFILE PAGE =================

async function showProfile() {
  app.innerHTML = `<div class="loader">Loading profile...</div>`;

  try {
    const user = await loadProfile();

    const image = user.photo || user.image || "";

    app.innerHTML = `
      <div class="card profile">
        ${image ? `
          <img class="avatar" src="${escapeHTML(image)}">
        ` : ""}

        <h2>${escapeHTML(getUserName(user))}</h2>
        <p>${escapeHTML(user.email || "")}</p>
        <p>${escapeHTML(user.username || "")}</p>
      </div>

      <h2>My Posts</h2>
      <div id="myPosts"></div>
    `;

    const result = await request("/posts");
    const data = getData(result);

    const allPosts = data.posts || [];

    const myPosts = allPosts.filter(post => {
      const author = post.user || post.author || {};
      return String(author._id || author.id) ===
        String(user._id || user.id);
    });

    document.getElementById("myPosts").innerHTML =
      myPosts.map(post => `
        <div class="post">
          <p>${escapeHTML(getPostText(post))}</p>
          <button onclick="showPost('${getPostId(post)}')">
            Details
          </button>
        </div>
      `).join("") || "<p>No posts yet.</p>";

  } catch (error) {
    toast(error.message);
  }
}

// ================= CHANGE PASSWORD =================

async function changePassword(event) {
  event.preventDefault();

  const form = event.target;

  const body = {
    password: form.password.value,
    newPassword: form.newPassword.value
  };

  if (body.newPassword.length < 6) {
    toast("New password is too short");
    return;
  }

  try {
    const result = await request(
      "/users/change-password",
      "PATCH",
      body
    );

    if (result.data?.token) {
      token = result.data.token;
      localStorage.setItem("token", token);
    }

    toast("Password changed successfully");
    showPage("home");
  } catch (error) {
    toast(error.message);
  }
}

// ================= PAGE NAVIGATION =================

function showPage(page) {
  updateNav();

  if (page === "home") {
    if (!token) return showPage("login");

    app.innerHTML = `<div class="loader">Loading posts...</div>`;
    loadPosts();
  }

  else if (page === "login") {
    app.innerHTML = `
      <div class="card auth-box">
        <h2>Login</h2>

        <form onsubmit="login(event)">
          <input name="login"
            placeholder="Email or Username" required>

          <input name="password"
            type="password"
            placeholder="Password" required>

          <button type="submit">Login</button>
        </form>

        <p class="link" onclick="showPage('signup')">
          Create a new account
        </p>
      </div>
    `;
  }

  else if (page === "signup") {
    app.innerHTML = `
      <div class="card auth-box">
        <h2>Create Account</h2>

        <form onsubmit="signup(event)">
          <input name="name" placeholder="Name" required>
          <input name="email" type="email"
            placeholder="Email" required>

          <input name="password" type="password"
            placeholder="Password" required>

          <input name="rePassword" type="password"
            placeholder="Confirm Password" required>

          <button type="submit">Sign Up</button>
        </form>

        <p class="link" onclick="showPage('login')">
          Already have an account? Login
        </p>
      </div>
    `;
  }

  else if (page === "profile") {
    if (!token) return showPage("login");
    showProfile();
  }

  else if (page === "password") {
    if (!token) return showPage("login");

    app.innerHTML = `
      <div class="card auth-box">
        <h2>Change Password</h2>

        <form onsubmit="changePassword(event)">
          <input name="password" type="password"
            placeholder="Current Password" required>

          <input name="newPassword" type="password"
            placeholder="New Password" required>

          <button type="submit">Change Password</button>
        </form>
      </div>
    `;
  }
}

// ================= START APP =================

async function startApp() {
  updateNav();

  if (token) {
    try {
      await loadProfile();
      showPage("home");
    } catch (error) {
      logout();
    }
  } else {
    showPage("login");
  }
}

startApp();
