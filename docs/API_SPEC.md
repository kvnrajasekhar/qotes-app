# Qotes API Contract & Response Specification

**Version:** 1.0  
**Date:** September 25, 2026  
**Base URL:** `https://api.qotes.com`  
**Document Owner:** K.V.N. Rajasekhar (Qotes Eng. Team head)

---

## 1. Standard Response Envelope

### 1.1 Success Response

All successful API responses follow this standard envelope format:

```typescript
{
  success: true;
  statusCode: number;
  message: string;
  data: T;
  meta?: {
    cursor?: string;
    hasMore?: boolean;
    total?: number;
    page?: number;
    limit?: number;
  };
}
```

**Example Success Response**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Quote retrieved successfully",
  "data": {
    "_id": "507f1f77bcf86cd799439011",
    "text": "The only way to do great work is to love what you do.",
    "author": "Steve Jobs",
    "creator": "507f1f77bcf86cd799439012",
    "category": "Motivation",
    "hashtags": ["work", "passion", "success"],
    "likes": 42,
    "saves": 15,
    "requotes": 8,
    "reactions": {
      "insightful": 12,
      "empowering": 18,
      "resonant": 8,
      "artistic": 2,
      "clap": 2
    },
    "isRequote": false,
    "createdAt": "2026-09-25T10:30:00.000Z"
  },
  "meta": {
    "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImNyZWF0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzA6MDAuMDAwWiJ9",
    "hasMore": true,
    "total": 150
  }
}
```

### 1.2 Failure Response

All error responses follow this standard envelope format:

```typescript
{
  success: false;
  statusCode: number;
  message: string;
  errors?: Array<{
    field: string;
    message: string;
  }>;
}
```

**Example Failure Response**:
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed",
  "errors": [
    {
      "field": "text",
      "message": "Quote text must be between 10 and 500 characters"
    },
    {
      "field": "hashtags",
      "message": "Maximum 5 hashtags allowed"
    }
  ]
}
```

### 1.3 HTTP Status Codes

| Code | Description | Usage |
|------|-------------|-------|
| 200 | OK | Successful GET, PUT, PATCH requests |
| 201 | Created | Successful POST request creating resource |
| 204 | No Content | Successful DELETE request |
| 400 | Bad Request | Invalid request parameters or validation errors |
| 401 | Unauthorized | Missing or invalid authentication token |
| 403 | Forbidden | Valid authentication but insufficient permissions |
| 404 | Not Found | Resource not found |
| 409 | Conflict | Resource already exists or conflicts with state |
| 422 | Unprocessable Entity | Semantic errors in request |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Unexpected server error |
| 503 | Service Unavailable | Service temporarily unavailable |

---

## 2. Authentication

### 2.1 Register

**Endpoint**: `POST /auth/signup`  
**Authentication**: None  
**Rate Limit**: 3 requests per minute

**Request Body**:
```typescript
{
  username: string;        // Required, 3-20 characters, alphanumeric
  email: string;          // Required, valid email format
  password: string;       // Required, 8-72 characters
  firstName?: string;     // Optional, max 50 characters
  lastName?: string;      // Optional, max 50 characters
  bio?: string;           // Optional, max 200 characters
  avatar?: File;          // Optional, image file (multipart/form-data)
}
```

**Success Response (201)**:
```json
{
  "success": true,
  "statusCode": 201,
  "message": "User registered successfully",
  "data": {}
}
```

**Error Responses**:
- `400`: Validation errors in request fields
- `409`: Username or email already exists

### 2.2 Login

**Endpoint**: `POST /auth/login`  
**Authentication**: None  
**Rate Limit**: 5 requests per minute

**Request Body**:
```typescript
{
  identifier: string;     // Required, username or email
  password: string;        // Required, user password
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "userId": "507f1f77bcf86cd799439011"
  }
}
```

**Headers**:
```
Set-Cookie: refreshToken=...; HttpOnly; Secure; Max-Age=604800; Path=/
```

**Error Responses**:
- `400`: Invalid request format
- `401`: Invalid credentials
- `429`: Too many login attempts

### 2.3 Refresh Token

**Endpoint**: `POST /auth/refresh`  
**Authentication**: Refresh token (httpOnly cookie)  
**Rate Limit**: 10 requests per minute

**Request Headers**:
```
Cookie: refreshToken=...
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Token refreshed successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Error Responses**:
- `401`: Invalid or expired refresh token
- `429`: Too many refresh attempts

### 2.4 Logout

**Endpoint**: `POST /auth/logout`
**Authentication**: Bearer JWT (access token)  
**Rate Limit**: None

**Request Headers**:
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Cookie: refreshToken=...
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Logged out successfully",
  "data": {}
}
```

**Headers**:
```
Set-Cookie: refreshToken=; HttpOnly; Secure; Max-Age=0; Path=/
```

### 2.5 Forgot Password

**Endpoint**: `POST /auth/forgot-password`  
**Authentication**: None  
**Rate Limit**: 3 requests per minute

**Request Body**:
```typescript
{
  email: string;    // Required, valid email format
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Password reset email sent",
  "data": {}
}
```

### 2.6 Reset Password

**Endpoint**: `POST /auth/forgotpassword/:userId/:token`  
**Authentication**: None  
**Rate Limit**: 3 requests per minute

**Request Parameters**:
- `userId`: User ID from reset email
- `token`: Reset token from email

**Request Body**:
```typescript
{
  newPassword: string;     // Required, 8-72 characters
  cnfPassword: string;     // Required, must match newPassword
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Password reset successful",
  "data": {}
}
```

---

## 3. Quotes

### 3.1 Create Quote

**Endpoint**: `POST /quote`  
**Authentication**: Bearer JWT  
**Rate Limit**: 10 requests per minute

**Request Headers**:
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Request Body**:
```typescript
{
  text?: string;              // Required for original quotes, 10-500 characters
  author?: string;            // Optional, default "Anonymous"
  category?: string;          // Optional, pre-defined category
  hashtags?: string[];        // Optional, max 5 hashtags
  taggedUsers?: string[];     // Optional, array of user IDs to mention
  isRequote?: boolean;        // Optional, default false
  parentQuoteId?: string;     // Required if isRequote is true
  isHiddenBySystem?: boolean; // Optional, default false (admin only)
}
```

**Success Response (201)**:
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Quote created successfully",
  "data": {
    "_id": "507f1f77bcf86cd799439011",
    "text": "The only way to do great work is to love what you do.",
    "author": "Steve Jobs",
    "creator": "507f1f77bcf86cd799439012",
    "category": "Motivation",
    "hashtags": ["work", "passion"],
    "likes": 0,
    "saves": 0,
    "requotes": 0,
    "reactions": {},
    "isRequote": false,
    "createdAt": "2026-09-25T10:30:00.000Z"
  }
}
```

**Error Responses**:
- `400`: Validation errors or missing required fields
- `401`: Invalid authentication token
- `404`: Parent quote not found (for requotes)

### 3.2 Get Quote by ID

**Endpoint**: `GET /quote/:id`  
**Authentication**: None (public)  
**Rate Limit**: 30 requests per minute

**Request Parameters**:
- `id`: Quote ID

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Quote retrieved successfully",
  "data": {
    "_id": "507f1f77bcf86cd799439011",
    "text": "The only way to do great work is to love what you do.",
    "author": "Steve Jobs",
    "creator": {
      "_id": "507f1f77bcf86cd799439012",
      "username": "stevejobs",
      "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg"
    },
    "category": "Motivation",
    "hashtags": ["work", "passion"],
    "likes": 42,
    "saves": 15,
    "requotes": 8,
    "reactions": {
      "insightful": 12,
      "empowering": 18,
      "resonant": 8,
      "artistic": 2,
      "clap": 2
    },
    "isRequote": false,
    "createdAt": "2026-09-25T10:30:00.000Z"
  }
}
```

**Error Responses**:
- `404`: Quote not found

### 3.3 Get All Quotes (Paginated)

**Endpoint**: `GET /quote`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Query Parameters**:
```typescript
{
  cursor?: string;     // Optional, pagination cursor
  limit?: number;     // Optional, default 20, max 100
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Quotes retrieved successfully",
  "data": {
    "quotes": [
      {
        "_id": "507f1f77bcf86cd799439011",
        "text": "The only way to do great work is to love what you do.",
        "author": "Steve Jobs",
        "creator": "507f1f77bcf86cd799439012",
        "category": "Motivation",
        "hashtags": ["work", "passion"],
        "likes": 42,
        "saves": 15,
        "requotes": 8,
        "reactions": {
          "insightful": 12,
          "empowering": 18,
          "resonant": 8,
          "artistic": 2,
          "clap": 2
        },
        "isRequote": false,
        "createdAt": "2026-09-25T10:30:00.000Z"
      }
    ],
    "pagination": {
      "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImNyZWF0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzA6MDAuMDAwWiJ9",
      "hasMore": true,
      "total": 150
    }
  }
}
```

### 3.4 Update Quote

**Endpoint**: `PATCH /quote/:id`  
**Authentication**: Bearer JWT  
**Rate Limit**: 10 requests per minute

**Request Parameters**:
- `id`: Quote ID

**Request Body**:
```typescript
{
  text?: string;          // Optional, 10-500 characters
  author?: string;        // Optional
  category?: string;      // Optional
  hashtags?: string[];    // Optional, max 5 hashtags
  isHiddenBySystem?: boolean; // Optional (admin only)
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Quote updated successfully",
  "data": {
    "_id": "507f1f77bcf86cd799439011",
    "text": "Updated quote text",
    "author": "Steve Jobs",
    "creator": "507f1f77bcf86cd799439012",
    "category": "Motivation",
    "hashtags": ["work", "passion"],
    "likes": 42,
    "saves": 15,
    "requotes": 8,
    "reactions": {
      "insightful": 12,
      "empowering": 18,
      "resonant": 8,
      "artistic": 2,
      "clap": 2
    },
    "isRequote": false,
    "createdAt": "2026-09-25T10:30:00.000Z"
  }
}
```

**Error Responses**:
- `400`: Validation errors
- `401`: Invalid authentication token
- `403`: Not authorized to update this quote
- `404`: Quote not found

### 3.5 Delete Quote

**Endpoint**: `DELETE /quote/:id`  
**Authentication**: Bearer JWT  
**Rate Limit**: 10 requests per minute

**Request Parameters**:
- `id`: Quote ID

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Quote deleted successfully",
  "data": {
    "_id": "507f1f77bcf86cd799439011"
  }
}
```

**Error Responses**:
- `401`: Invalid authentication token
- `403`: Not authorized to delete this quote
- `404`: Quote not found

### 3.6 Get User Quotes

**Endpoint**: `GET /quote/me`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Query Parameters**:
```typescript
{
  cursor?: string;     // Optional, pagination cursor
  limit?: number;     // Optional, default 20, max 100
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User quotes retrieved successfully",
  "data": {
    "quotes": [
      {
        "_id": "507f1f77bcf86cd799439011",
        "text": "The only way to do great work is to love what you do.",
        "author": "Steve Jobs",
        "creator": "507f1f77bcf86cd799439012",
        "category": "Motivation",
        "hashtags": ["work", "passion"],
        "likes": 42,
        "saves": 15,
        "requotes": 8,
        "reactions": {
          "insightful": 12,
          "empowering": 18,
          "resonant": 8,
          "artistic": 2,
          "clap": 2
        },
        "isRequote": false,
        "createdAt": "2026-09-25T10:30:00.000Z"
      }
    ],
    "pagination": {
      "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImNyZWF0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzA6MDAuMDAwWiJ9",
      "hasMore": true,
      "total": 45
    }
  }
}
```

---

## 4. Feeds

### 4.1 Global Feed

**Endpoint**: `GET /feed`
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Query Parameters**:
```typescript
{
  cursor?: string;     // Optional, pagination cursor
  limit?: number;     // Optional, default 10, max 50
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Quotes retrieved successfully",
  "data": {
    "quotes": [
      {
        "_id": "507f1f77bcf86cd799439011",
        "text": "The only way to do great work is to love what you do.",
        "author": "Steve Jobs",
        "creator": {
          "_id": "507f1f77bcf86cd799439012",
          "username": "stevejobs",
          "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg"
        },
        "category": "Motivation",
        "hashtags": ["work", "passion"],
        "likes": 42,
        "saves": 15,
        "requotes": 8,
        "reactions": {
          "insightful": 12,
          "empowering": 18,
          "resonant": 8,
          "artistic": 2,
          "clap": 2
        },
        "isRequote": false,
        "createdAt": "2026-09-25T10:30:00.000Z"
      }
    ],
    "pagination": {
      "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImNyZWF0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzA6MDAuMDAwWiJ9",
      "hasMore": true
    }
  }
}
```

### 4.2 Following Feed

**Endpoint**: `GET /feed/following`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Query Parameters**:
```typescript
{
  cursor?: string;     // Optional, pagination cursor
  limit?: number;     // Optional, default 10, max 50
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Feed loaded",
  "data": {
    "quotes": [
      {
        "_id": "507f1f77bcf86cd799439011",
        "text": "The only way to do great work is to love what you do.",
        "author": "Steve Jobs",
        "creator": {
          "_id": "507f1f77bcf86cd799439012",
          "username": "stevejobs",
          "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg"
        },
        "category": "Motivation",
        "hashtags": ["work", "passion"],
        "likes": 42,
        "saves": 15,
        "requotes": 8,
        "reactions": {
          "insightful": 12,
          "empowering": 18,
          "resonant": 8,
          "artistic": 2,
          "clap": 2
        },
        "isRequote": false,
        "createdAt": "2026-09-25T10:30:00.000Z"
      }
    ],
    "pagination": {
      "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImNyZWF0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzA6MDAuMDAwWiJ9",
      "hasMore": true
    }
  }
}
```

### 4.3 Discover Feed

**Endpoint**: `GET /feed/discover`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Query Parameters**:
```typescript
{
  cursor?: string;     // Optional, pagination cursor
  limit?: number;     // Optional, default 10, max 50
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Discover feed loaded",
  "data": {
    "quotes": [
      {
        "_id": "507f1f77bcf86cd799439011",
        "text": "The only way to do great work is to love what you do.",
        "author": "Steve Jobs",
        "creator": {
          "_id": "507f1f77bcf86cd799439012",
          "username": "stevejobs",
          "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg"
        },
        "category": "Motivation",
        "hashtags": ["work", "passion"],
        "likes": 42,
        "saves": 15,
        "requotes": 8,
        "reactions": {
          "insightful": 12,
          "empowering": 18,
          "resonant": 8,
          "artistic": 2,
          "clap": 2
        },
        "isRequote": false,
        "createdAt": "2026-09-25T10:30:00.000Z"
      }
    ],
    "pagination": {
      "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImNyZWF0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzA6MDAuMDAwWiJ9",
      "hasMore": true
    }
  }
}
```

### 4.4 User Quotes Feed

**Endpoint**: `GET /feed/q/:targetuserId`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Parameters**:
- `targetuserId`: Target user ID

**Request Query Parameters**:
```typescript
{
  cursor?: string;     // Optional, pagination cursor
  limit?: number;     // Optional, default 10, max 50
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User quotes retrieved successfully",
  "data": {
    "quotes": [
      {
        "_id": "507f1f77bcf86cd799439011",
        "text": "The only way to do great work is to love what you do.",
        "author": "Steve Jobs",
        "creator": {
          "_id": "507f1f77bcf86cd799439012",
          "username": "stevejobs",
          "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg"
        },
        "category": "Motivation",
        "hashtags": ["work", "passion"],
        "likes": 42,
        "saves": 15,
        "requotes": 8,
        "reactions": {
          "insightful": 12,
          "empowering": 18,
          "resonant": 8,
          "artistic": 2,
          "clap": 2
        },
        "isRequote": false,
        "createdAt": "2026-09-25T10:30:00.000Z"
      }
    ],
    "pagination": {
      "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImNyZWF0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzA6MDAuMDAwWiJ9",
      "hasMore": true
    }
  }
}
```

---

## 5. Reactions

### 5.1 Toggle Reaction

**Endpoint**: `POST /reaction/:quoteId/toggle`  
**Authentication**: Bearer JWT  
**Rate Limit**: 20 requests per minute

**Request Parameters**:
- `quoteId`: Quote ID

**Request Body**:
```typescript
{
  type: "like" | "inspriring" | "thoughtful" | "realatable" | "eye-opening";
  action: "add" | "remove" | "update";
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Reaction updated successfully",
  "data": {
    "quoteId": "507f1f77bcf86cd799439011",
    "userReaction": "inspriring",
    "breakdown": {
      "insightful": 12,
      "empowering": 19,
      "resonant": 8,
      "artistic": 2,
      "clap": 2
    },
    "total": 43
  }
}
```

**Error Responses**:
- `400`: Invalid reaction type or action
- `401`: Invalid authentication token
- `404`: Quote not found

### 5.2 Get Reaction Breakdown

**Endpoint**: `GET /reaction/:quoteId`  
**Authentication**: None (public)  
**Rate Limit**: 30 requests per minute

**Request Parameters**:
- `quoteId`: Quote ID

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Reaction breakdown retrieved",
  "data": {
    "quoteId": "507f1f77bcf86cd799439011",
    "breakdown": {
      "insightful": 12,
      "empowering": 18,
      "resonant": 8,
      "artistic": 2,
      "clap": 2
    },
    "total": 42,
    "userReaction": "inspriring"  // Only present if authenticated
  }
}
```

### 5.3 Get Reaction Users

**Endpoint**: `GET /reaction/:quoteId/users`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Parameters**:
- `quoteId`: Quote ID

**Request Query Parameters**:
```typescript
{
  type?: string;      // Optional, filter by reaction type
  cursor?: string;    // Optional, pagination cursor
  limit?: number;    // Optional, default 20, max 100
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Reaction users retrieved",
  "data": {
    "users": [
      {
        "_id": "507f1f77bcf86cd799439012",
        "username": "stevejobs",
        "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg",
        "type": "inspriring",
        "reactedAt": "2026-09-25T10:35:00.000Z"
      }
    ],
    "pagination": {
      "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMiIsInJlYWN0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzU6MDAuMDAwWiJ9",
      "hasMore": true,
      "total": 42
    }
  }
}
```

---

## 6. Collections

### 6.1 Get User Collections

**Endpoint**: `GET /collections`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Collections retrieved successfully",
  "data": {
    "collections": [
      {
        "_id": "507f1f77bcf86cd799439013",
        "name": "Bookmarks",
        "description": "My saved quotes",
        "isPrivate": true,
        "isDefault": true,
        "itemCount": 15,
        "createdAt": "2026-09-20T10:30:00.000Z"
      },
      {
        "_id": "507f1f77bcf86cd799439014",
        "name": "Philosophy",
        "description": "Philosophical quotes",
        "isPrivate": false,
        "isDefault": false,
        "itemCount": 8,
        "createdAt": "2026-09-22T15:45:00.000Z"
      }
    ],
    "total": 2
  }
}
```

### 6.2 Create Collection

**Endpoint**: `POST /collections`  
**Authentication**: Bearer JWT  
**Rate Limit**: 10 requests per minute

**Request Body**:
```typescript
{
  name: string;         // Required, 1-50 characters
  description?: string; // Optional, max 200 characters
  isPrivate?: boolean;  // Optional, default false
}
```

**Success Response (201)**:
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Collection created successfully",
  "data": {
    "_id": "507f1f77bcf86cd799439014",
    "name": "Philosophy",
    "description": "Philosophical quotes",
    "isPrivate": false,
    "isDefault": false,
    "itemCount": 0,
    "createdAt": "2026-09-25T10:30:00.000Z"
  }
}
```

**Error Responses**:
- `400`: Validation errors
- `401`: Invalid authentication token
- `409`: Collection name already exists for user

### 6.3 Get Collection Items

**Endpoint**: `GET /collections/:id/items`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Parameters**:
- `id`: Collection ID

**Request Query Parameters**:
```typescript
{
  cursor?: string;     // Optional, pagination cursor
  limit?: number;     // Optional, default 20, max 100
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Collection items retrieved",
  "data": {
    "collection": {
      "_id": "507f1f77bcf86cd799439014",
      "name": "Philosophy",
      "description": "Philosophical quotes",
      "isPrivate": false
    },
    "items": [
      {
        "_id": "507f1f77bcf86cd799439011",
        "text": "The only way to do great work is to love what you do.",
        "author": "Steve Jobs",
        "creator": {
          "_id": "507f1f77bcf86cd799439012",
          "username": "stevejobs",
          "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg"
        },
        "addedAt": "2026-09-25T10:30:00.000Z"
      }
    ],
    "pagination": {
      "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImFkZGVkQXQiOiIyMDI2LTA5LTI1VDEwOjMwOjAwLjAwMFoifQ==",
      "hasMore": true,
      "total": 8
    }
  }
}
```

**Error Responses**:
- `401`: Invalid authentication token
- `403`: Not authorized to access this collection
- `404`: Collection not found

### 6.4 Add Item to Collection

**Endpoint**: `POST /collections/:id/items`  
**Authentication**: Bearer JWT  
**Rate Limit**: 20 requests per minute

**Request Parameters**:
- `id`: Collection ID

**Request Body**:
```typescript
{
  quoteId: string;    // Required, quote ID to add
}
```

**Success Response (201)**:
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Item added to collection",
  "data": {
    "collectionId": "507f1f77bcf86cd799439014",
    "quoteId": "507f1f77bcf86cd799439011",
    "addedAt": "2026-09-25T10:30:00.000Z"
  }
}
```

**Error Responses**:
- `400`: Validation errors
- `401`: Invalid authentication token
- `403`: Not authorized to modify this collection
- `404`: Collection or quote not found
- `409`: Quote already in collection

### 6.5 Remove Item from Collection

**Endpoint**: `DELETE /collections/:id/items/:quoteId`  
**Authentication**: Bearer JWT  
**Rate Limit**: 20 requests per minute

**Request Parameters**:
- `id`: Collection ID
- `quoteId`: Quote ID to remove

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Item removed from collection",
  "data": {
    "collectionId": "507f1f77bcf86cd799439014",
    "quoteId": "507f1f77bcf86cd799439011"
  }
}
```

**Error Responses**:
- `401`: Invalid authentication token
- `403`: Not authorized to modify this collection
- `404`: Collection or item not found

---

## 7. Social

### 7.1 Set Follow State

**Endpoint**: `POST /user/:id/follow`  
**Authentication**: Bearer JWT  
**Rate Limit**: 20 requests per minute

**Request Parameters**:
- `id`: Target user ID

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User followed successfully",
  "data": {
    "followed": true,
    "followerCount": 123,
    "followingCount": 45
  }
}
```

**Error Responses**:
- `400`: Cannot follow yourself
- `401`: Invalid authentication token
- `404`: User not found
- `409`: Already following this user

Both POST aliases require JSON `{ "followed": true }` or `{ "followed": false }`.
Retries preserve state, counters and Activity notices. Missing/non-boolean `followed` returns 400.
Deploy the updated app with this server contract.

### 7.2 Get User Followers

**Endpoint**: `GET /user/:userId/followers`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Parameters**:
- `userId`: Target user ID

**Request Query Parameters**:
```typescript
{
  cursor?: string;     // Optional, pagination cursor
  limit?: number;     // Optional, default 20, max 100
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Followers fetched",
  "data": {
    "users": [
      {
        "_id": "507f1f77bcf86cd799439012",
        "username": "stevejobs",
        "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg",
        "isFollowing": true,
        "followedAt": "2026-09-25T10:30:00.000Z"
      }
    ],
    "pagination": {
      "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMiIsImZvbGxvd2VkQXQiOiIyMDI2LTA5LTI1VDEwOjMwOjAwLjAwMFoifQ==",
      "hasMore": true,
      "total": 123
    }
  }
}
```

### 7.3 Get User Following

**Endpoint**: `GET /user/:userId/following`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Parameters**:
- `userId`: Target user ID

**Request Query Parameters**:
```typescript
{
  cursor?: string;     // Optional, pagination cursor
  limit?: number;     // Optional, default 20, max 100
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Following fetched",
  "data": {
    "users": [
      {
        "_id": "507f1f77bcf86cd799439013",
        "username": "billgates",
        "avatarUrl": "https://cdn.qotes.com/avatars/billgates.jpg",
        "isFollowing": true,
        "followedAt": "2026-09-25T10:30:00.000Z"
      }
    ],
    "pagination": {
      "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMyIsImZvbGxvd2VkQXQiOiIyMDI2LTA5LTI1VDEwOjMwOjAwLjAwMFoifQ==",
      "hasMore": true,
      "total": 45
    }
  }
}
```

### 7.4 Update User Preferences

**Endpoint**: `POST /user/:id/preferences`  
**Authentication**: Bearer JWT  
**Rate Limit**: 10 requests per minute

**Request Parameters**:
- `id`: User ID (must match authenticated user)

**Request Body**:
```typescript
{
  notInterestedCategories?: string[];    // Optional, categories to filter
  notInterestedHashtags?: string[];      // Optional, hashtags to filter
  notInterestedAuthors?: string[];      // Optional, authors to filter
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Preferences updated successfully",
  "data": {
    "notInterestedCategories": ["Politics", "Sports"],
    "notInterestedHashtags": ["news", "politics"],
    "notInterestedAuthors": []
  }
}
```

**Error Responses**:
- `400`: Validation errors
- `401`: Invalid authentication token
- `403`: Not authorized to modify these preferences

---

### 7.5 Mark a User as Not Interested

**Endpoint**: `POST /preferences/not-interested`

**Authentication**: Bearer JWT

**Request Body**:
```typescript
{
  type: "user";
  targetId: string;  // Creator user ID
  reason?: string;
}
```

**Success Response (201)**: `{ success: true, statusCode: 201, message: "We'll show you less of this user.", data: preference }`. The preference object shape is not specified here.

---

### 7.6 Report a User

**Endpoint**: `POST /safety/report`

**Authentication**: Not specified; the client includes the Bearer token when one is available.

**Request Body**:
```typescript
{
  username: string;
  reason?: "Spam" | "Harassment or bullying" | "Hate speech" | "Impersonation" | "Other";
}
```

The reason is optional. The success response shape is not specified; the client treats any successful HTTP response as submitted.

---

## 8. Users

### 8.1 Get User Profile

**Endpoint**: `GET /user/u/:username`  
**Authentication**: None (public)  
**Rate Limit**: 30 requests per minute

**Request Parameters**:
- `username`: Username

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User retrieved successfully",
  "data": {
    "_id": "507f1f77bcf86cd799439012",
    "username": "stevejobs",
    "firstName": "Steve",
    "lastName": "Jobs",
    "bio": "Co-founder of Apple Inc.",
    "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg",
    "stats": {
      "followerCount": 123,
      "followingCount": 45,
      "quoteCount": 67
    },
    "isFollowing": false,
    "isBlocked": false,
    "createdAt": "2026-08-15T10:30:00.000Z"
  }
}
```

**Error Responses**:
- `404`: User not found

### 8.2 Get Current User Profile

**Endpoint**: `GET /user/profile/me`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User profile retrieved successfully",
  "data": {
    "_id": "507f1f77bcf86cd799439012",
    "username": "stevejobs",
    "email": "steve@apple.com",
    "firstName": "Steve",
    "lastName": "Jobs",
    "bio": "Co-founder of Apple Inc.",
    "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg",
    "stats": {
      "followerCount": 123,
      "followingCount": 45,
      "quoteCount": 67
    },
    "createdAt": "2026-08-15T10:30:00.000Z"
  }
}
```

### 8.3 Update Current User Profile

**Endpoint**: `PATCH /user/profile/me`  
**Authentication**: Bearer JWT  
**Rate Limit**: 10 requests per minute

**Request Body**:
```typescript
{
  firstName?: string;     // Optional, max 50 characters
  lastName?: string;      // Optional, max 50 characters
  email?: string;         // Optional, valid email format
  bio?: string;           // Optional, max 200 characters
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User profile updated successfully",
  "data": {
    "_id": "507f1f77bcf86cd799439012",
    "username": "stevejobs",
    "email": "steve.new@apple.com",
    "firstName": "Steven",
    "lastName": "Jobs",
    "bio": "Updated bio",
    "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs.jpg",
    "stats": {
      "followerCount": 123,
      "followingCount": 45,
      "quoteCount": 67
    }
  }
}
```

**Error Responses**:
- `400`: Validation errors
- `401`: Invalid authentication token
- `409`: Email already in use

### 8.4 Update User Avatar

**Endpoint**: `PUT /user/avatar`  
**Authentication**: Bearer JWT  
**Rate Limit**: 5 requests per hour

**Request Body**:
```
multipart/form-data
avatar: File (image/jpeg or image/png, max 5 MiB)
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Avatar updated successfully",
  "data": {
    "avatarUrl": "https://cdn.qotes.com/avatars/stevejobs_new.jpg"
  }
}
```

**Error Responses**:
- `400`: Invalid file format or size
- `401`: Invalid authentication token

### 8.5 Get Suggested Users

**Endpoint**: `GET /user/suggested`  
**Authentication**: Bearer JWT  
**Rate Limit**: 30 requests per minute

**Request Query Parameters**:
```typescript
{
  limit?: number;     // Optional, default 8, max 20
}
```

**Success Response (200)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Suggested users retrieved successfully",
  "data": {
    "users": [
      {
        "_id": "507f1f77bcf86cd799439013",
        "username": "billgates",
        "avatarUrl": "https://cdn.qotes.com/avatars/billgates.jpg",
        "stats": {
          "followerCount": 89,
          "followingCount": 23,
          "quoteCount": 34
        },
        "isFollowing": false
      }
    ]
  }
}
```

---

## 9. Observability Endpoints

### 9.1 Health Check

**Endpoint**: `GET /health`  
**Authentication**: None  
**Rate Limit**: None

**Success Response (200)**:
```json
{
  "status": "ok",
  "timestamp": "2026-09-25T10:30:00.000Z",
  "uptime": 86400
}
```

### 9.2 Readiness Check

**Endpoint**: `GET /ready`  
**Authentication**: None  
**Rate Limit**: None

**Success Response (200)**:
```json
{
  "status": "ready",
  "checks": {
    "database": "ok",
    "redis": "ok",
    "kafka": "ok"
  }
}
```

**Failure Response (503)**:
```json
{
  "status": "not-ready",
  "checks": {
    "database": "failed",
    "redis": "ok",
    "kafka": "ok"
  }
}
```

### 9.3 Metrics

**Endpoint**: `GET /metrics`  
**Authentication**: None (internal use)  
**Rate Limit**: None  
**Format**: Prometheus text format

**Response (text/plain)**:
```
# HELP http_request_duration_seconds Duration of HTTP requests in seconds
# TYPE http_request_duration_seconds histogram
http_request_duration_seconds_bucket{le="0.1"} 1234
http_request_duration_seconds_bucket{le="0.5"} 4567
http_request_duration_seconds_bucket{le="1.0"} 7890
http_request_duration_seconds_bucket{le="+Inf"} 8901
http_request_duration_seconds_sum 450.5
http_request_duration_seconds_count 8901

# HELP active_connections Number of active connections
# TYPE active_connections gauge
active_connections 42

# HELP redis_commands_total Total Redis commands executed
# TYPE redis_commands_total counter
redis_commands_total 1234567
```

---

## 10. Error Response Codes

### 10.1 Validation Errors (400)

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed",
  "errors": [
    {
      "field": "text",
      "message": "Quote text must be between 10 and 500 characters"
    }
  ]
}
```

### 10.2 Authentication Errors (401)

```json
{
  "success": false,
  "statusCode": 401,
  "message": "Invalid or expired authentication token",
  "errors": []
}
```

### 10.3 Authorization Errors (403)

```json
{
  "success": false,
  "statusCode": 403,
  "message": "You do not have permission to perform this action",
  "errors": []
}
```

### 10.4 Not Found Errors (404)

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Resource not found",
  "errors": []
}
```

### 10.5 Conflict Errors (409)

```json
{
  "success": false,
  "statusCode": 409,
  "message": "Resource already exists",
  "errors": [
    {
      "field": "username",
      "message": "Username already taken"
    }
  ]
}
```

### 10.6 Rate Limit Errors (429)

```json
{
  "success": false,
  "statusCode": 429,
  "message": "Rate limit exceeded. Please try again later.",
  "errors": [],
  "meta": {
    "retryAfter": 30
  }
}
```

### 10.7 Server Errors (500)

```json
{
  "success": false,
  "statusCode": 500,
  "message": "Internal server error",
  "errors": []
}
```

---

## 11. Cursor Pagination

### 11.1 Cursor Format

Cursors are base64-encoded JSON strings containing pagination state:

```typescript
interface Cursor {
  id: string;
  createdAt: string;
  [key: string]: any;
}
```

**Example**:
```
eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImNyZWF0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzA6MDAuMDAwWiJ9
```

Decoded:
```json
{
  "id": "507f1f77bcf86cd799439011",
  "createdAt": "2026-09-25T10:30:00.000Z"
}
```

### 11.2 Pagination Usage

**Initial Request**:
```
GET /feed?limit=10
```

**Subsequent Request**:
```
GET /feed?limit=10&cursor=eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImNyZWF0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzA6MDAuMDAwWiJ9
```

**Response Meta**:
```json
{
  "meta": {
    "cursor": "eyJpZCI6IjUwN2YxZjc3YmNmODZjZDc5OTQzOTAxMSIsImNyZWF0ZWRBdCI6IjIwMjYtMDktMjVUMTA6MzA6MDAuMDAwWiJ9",
    "hasMore": true,
    "total": 150
  }
}
```

---

## 12. Webhook Events (Future)

### 12.1 Event Types

```typescript
type WebhookEvent = 
  | 'quote.created'
  | 'quote.updated'
  | 'quote.deleted'
  | 'reaction.added'
  | 'reaction.removed'
  | 'user.followed'
  | 'user.unfollowed'
  | 'collection.created'
  | 'collection.updated';
```

### 12.2 Webhook Payload

```json
{
  "id": "evt_1234567890",
  "type": "reaction.added",
  "timestamp": "2026-09-25T10:30:00.000Z",
  "data": {
    "quoteId": "507f1f77bcf86cd799439011",
    "userId": "507f1f77bcf86cd799439012",
    "reactionType": "inspriring"
  }
}
```

---

**Document Control**
- **Last Updated**: September 25, 2026
-  **Next Review**: November/December, 2026
- **Approved By**: K.V.N. Rajasekhar (Qotes Eng. Team Head)
- **Change History**: Initial version for Phase 1 production release

## Client comments and search integration (2026-12-10)

Profile activity uses Posts, Replies, and Requotes tabs. Posts and Requotes split
`GET /feed/q/:userId` by `isRequote`, following cursors past nonmatching pages.
`GET /comments/by-user/:userId?cursor&limit` returns `{ comments, pagination }`
using the existing comment shape. It supports optional authentication and lists
both root comments and replies by that author, newest first by `createdAt, _id`.
The default limit is 20 (maximum 100). Deleted comments, unavailable accounts,
blocked authors/quote owners, hidden quotes and deletion-hidden quote ancestry
are excluded. Invalid IDs/cursors return 400; unavailable profiles return 404;
blocked profiles return 403. Only public author identity fields are returned.
Bookmarks remain accessible at `/collections` rather than as a profile tab.

This client uses the comments/search contract implemented on the server's codex/phase-1-2 branch.
The server checkout must include those endpoints before enabling this client against it.

- Search opens at /search from the Home search button and permits guest reads.
- GET /search accepts q, type (quotes/users/hashtags), cursor and limit. The client requests 20 items per page and validates the returned type, items and cursor pagination.
- Quotes, People and Hashtags are separate result tabs. Input is debounced by 300 ms and old query requests are cancellable. Selecting a hashtag searches quotes using #tag.
- GET /quote/:id uses optional authentication, matching the guest-readable quote detail route.
- Quote details display Comments alongside Reactions. The former reflections request, hook and cache key are removed.
- GET /quotes/:quoteId/comments lists root comments. GET /comments/:commentId/replies lists one-level replies.
- POST /quotes/:quoteId/comments sends trimmed text and optional parentCommentId. Text is limited to 2000 UTF-16 code units.
- Creation sends an Idempotency-Key that is retained with an unchanged draft after a failed request and across the shared client's token-refresh retry.
- PATCH /comments/:commentId edits an owned comment. DELETE /comments/:commentId requires confirmation and uses the same ownership rules as the server.
- Deleted root comments display a placeholder and retain access to replies. Failed submissions preserve their drafts and expose errors inline.
- Comment/search queries are scoped by viewer identity. Mutations invalidate affected comment lists, quote details, feed/search quotes and notification queries.
- Empty, error, retry and next-page states are displayed explicitly. Malformed responses fail visibly instead of being converted to empty lists.

The web HTML template consumes Expo SDK 58 server document head/body nodes so its scripts, styles and hydration assets are included.

NativeWind web theme synchronization uses the resolved scheme for class-based dark mode. Native platforms continue to track the configured preference.


## 14. Activity and safety settings

All routes below require Bearer authentication. They use the standard response envelope.
Activity is a persisted in-app inbox; it does not require an open socket.

| Method | Path | Data / behavior |
| --- | --- | --- |
| GET | `/notification?cursor&limit&unreadOnly` | `{ notifications, pagination }`; limit 1–50, default 20; unreadOnly is `true` or `false` |
| GET | `/notification/unread-count` | `{ unreadCount }`, excluding deleted and bidirectionally blocked senders |
| PATCH | `/notification/:id/read` | Mark an owned, undeleted notice read |
| POST | `/notification/read-all` | `{ modifiedCount }`; mark all owned notices read |
| DELETE | `/notification/:id` | Soft-dismiss an owned notice; updates the unread count |
| GET | `/safety/blocks?cursor` | `{ blocks: [{ _id, user: { _id, username, avatarUrl? }, createdAt }], pagination }` |
| DELETE | `/safety/block/:userId` | `{ blocked: false }`; idempotent unblock, without restoring follow relationships |
| GET | `/preferences/not-interested?cursor` | `{ preferences: [{ _id, type, targetId, reason, label, createdAt, updatedAt }], pagination }` |
| DELETE | `/preferences/not-interested/:id` | `{ removed: true }`; idempotently remove only the caller's exclusion |

All three lists order by descending `createdAt, _id`, with opaque compound cursors.
Safety lists return 20 rows per page. Malformed IDs/cursors return 400.
An exclusion type is `QUOTE`, `AUTHOR`, or `TAG`; legacy input `USER` maps to `AUTHOR`.
Exclusion IDs identify the preference to delete; blocked account IDs identify the user to unblock.
Preference saves validate and lock the active caller and existing quote/account target in a transaction.

Activity fields are `_id, sender, type, message, referenceId?, referenceType?, metadata,
isRead, isDeleted, createdAt, updatedAt`. Populated senders expose only public identity fields;
a missing sender is permitted when rendering an existing notice.
Types retain their existing wire names: `LIKE_QUOTE` (all five reactions),
`COMMENT_QUOTE`, `REPLY_COMMENT`, `FOLLOW_USER`, `REQUOTE_QUOTE`, `MENTION_USER`, `SYSTEM`.
For comment/reply notices, `metadata.quoteId` is the navigation target.
Quote references navigate to the quote; follow references navigate to the sender's profile.
The current client polls the inbox/badge every 30 seconds and refreshes after read/dismiss operations.
Socket delivery is best effort after commit; cross-process socket fan-out and device push are outside this implementation.

Set `NOTIFICATIONS_ENABLED=true` to produce Activity events (the example environment enables it).
Follow/reaction/echo/mention events commit with their originating action; self events are skipped.
Reaction intent replay does not produce another notice. Changing a reaction replaces its prior notice;
removing a reaction or unfollowing removes the corresponding obsolete notice.
The inbox and unread count apply the same bidirectional block filter.

This replaces the older proposed notifications contract. The client uses the implemented singular `/notification` routes above.


### Follow and avatar integration update (2026-12-12)

Follow requests use userApiV1.setFollow(targetUserId, followed), preserving the explicit desired boolean during authentication retries. Empty toggle requests are no longer supported. Avatar uploads accept one JPEG/PNG image up to 5 MiB, with server content checks; replacement permits 5 attempts/hour and only removes the previous image after the new URL commits. See the server API specification for all request bounds and throttles.


### Native login/refresh platform header (2026-12-13)

The shared HTTP client sends X-Client-Platform: native on native requests and X-Client-Platform: web on browser requests, including unauthenticated login, refresh, logout and authentication retries. This is required by the server native-only authentication contract. Native clients receive refresh tokens in JSON and send them through the existing body/header contract; browser clients continue using HttpOnly cookies. The header does not replace authentication.
