# Chef API Integration Guide

## Overview
This guide provides a comprehensive overview of the Chef API endpoints for integrating the Chef UI. It covers all functionalities up to the combo management section, including chef details, preferences, menu items, meal boxes, and combos.

---

## API Endpoints

### 1. Get All Chefs
**Endpoint:** `GET /chefs`

**Description:** Fetches all active chefs.

**Response:**
```json
[
  {
    "chefId": "string",
    "name": "string",
    "kitchenName": "string",
    "isActive": true
  }
]
```

---

### 2. Get Chef by ID
**Endpoint:** `GET /chefs/:id`

**Description:** Fetches detailed information about a specific chef.

**Response:**
```json
{
  "chefId": "string",
  "name": "string",
  "kitchenName": "string",
  "bio": "string",
  "specialities": ["string"],
  "cuisines": ["string"],
  "isVegOnly": true,
  "eatingPreference": "string",
  "experience": "number",
  "rating": "number",
  "totalRatings": "number",
  "sales": "number",
  "verification": "string",
  "profilePicture": "string",
  "coverPhoto": "string",
  "kitchenImages": ["string"],
  "location": {
    "type": "Point",
    "coordinates": ["number", "number"]
  },
  "serviceArea": {
    "radius": "number"
  },
  "availability": {
    "monday": { "available": true, "hours": "string" },
    "tuesday": { "available": true, "hours": "string" }
  },
  "filters": {
    "priceRange": "string",
    "tags": ["string"],
    "specialDiets": ["string"]
  },
  "isActive": true,
  "leadTime": "number",
  "joinedOn": "string",
  "contactInfo": {
    "phone": "string",
    "email": "string"
  },
  "socialMedia": {
    "facebook": "string",
    "instagram": "string"
  },
  "responseTime": "string",
  "requestSettings": {
    "maxRequests": "number",
    "minLeadTime": "number"
  }
}
```

---

### 3. Get Chef Menu
**Endpoint:** `GET /chefs/:id/menu`

**Description:** Fetches all menu items for a specific chef.

**Response:**
```json
{
  "message": "Success",
  "data": [
    {
      "name": "string",
      "description": "string",
      "price": "number",
      "isVeg": true,
      "photo": "string",
      "tags": ["string"],
      "keyIngredients": ["string"],
      "rating": "number"
    }
  ]
}
```

---

### 4. Chef Menu Management

#### Add Menu Item
**Endpoint:** `POST /chefs/:id/menu`

**Description:** Adds a new menu item for a chef.

**Request Body:**
```json
{
  "name": "string",
  "description": "string",
  "price": "number",
  "isVeg": true,
  "tags": ["string"],
  "keyIngredients": ["string"],
  "photo": "string"
}
```

**Response:**
```json
{
  "message": "Menu item added successfully",
  "menuItem": {
    "id": "string",
    "name": "string",
    "description": "string",
    "price": "number",
    "isVeg": true,
    "tags": ["string"],
    "keyIngredients": ["string"],
    "photo": "string"
  }
}
```

#### Get Menu Items
**Endpoint:** `GET /chefs/:id/menu`

**Description:** Fetches all menu items for a specific chef.

**Response:**
```json
{
  "message": "Success",
  "data": [
    {
      "name": "string",
      "description": "string",
      "price": "number",
      "isVeg": true,
      "photo": "string",
      "tags": ["string"],
      "keyIngredients": ["string"],
      "rating": "number"
    }
  ]
}
```

#### Update Menu Item
**Endpoint:** `PUT /chefs/:id/menu/:menuItemId`

**Description:** Updates an existing menu item.

**Request Body:**
```json
{
  "name": "string",
  "description": "string",
  "price": "number",
  "isVeg": true,
  "tags": ["string"],
  "keyIngredients": ["string"],
  "photo": "string"
}
```

**Response:**
```json
{
  "message": "Menu item updated successfully",
  "menuItem": {
    "id": "string",
    "name": "string",
    "description": "string",
    "price": "number",
    "isVeg": true,
    "tags": ["string"],
    "keyIngredients": ["string"],
    "photo": "string"
  }
}
```

#### Delete Menu Item
**Endpoint:** `DELETE /chefs/:id/menu/:menuItemId`

**Description:** Deletes a menu item.

**Response:**
```json
{
  "message": "Menu item deleted successfully"
}
```

---

### 5. Meal Box Management

#### Add Meal Box
**Endpoint:** `POST /chefs/:id/meal-box`

**Description:** Creates a new meal box for a chef.

**Request Body:**
```json
{
  "name": "string",
  "description": "string",
  "price": "number",
  "dishes": [
    {
      "menuItem": "string",
      "quantity": "number"
    }
  ],
  "tags": ["string"],
  "photo": "string"
}
```

**Response:**
```json
{
  "message": "Meal box created successfully",
  "mealBox": {
    "id": "string",
    "name": "string",
    "description": "string",
    "price": "number",
    "isVeg": true,
    "dishes": [
      {
        "menuItem": {
          "id": "string",
          "name": "string",
          "description": "string",
          "price": "number",
          "isVeg": true,
          "photo": "string"
        },
        "quantity": "number"
      }
    ],
    "tags": ["string"],
    "photo": "string"
  }
}
```

#### Get Meal Boxes
**Endpoint:** `GET /chefs/:id/meal-boxes`

**Description:** Fetches all meal boxes for a specific chef.

**Response:**
```json
{
  "message": "Success",
  "data": [
    {
      "id": "string",
      "name": "string",
      "description": "string",
      "price": "number",
      "isVeg": true,
      "dishes": [
        {
          "menuItem": {
            "id": "string",
            "name": "string",
            "description": "string",
            "price": "number",
            "isVeg": true,
            "photo": "string"
          },
          "quantity": "number"
        }
      ],
      "tags": ["string"],
      "photo": "string"
    }
  ]
}
```

#### Update Meal Box
**Endpoint:** `PUT /chefs/:id/meal-boxes/:mealBoxId`

**Description:** Updates an existing meal box.

**Request Body:**
```json
{
  "name": "string",
  "description": "string",
  "price": "number",
  "dishes": [
    {
      "menuItem": "string",
      "quantity": "number"
    }
  ],
  "tags": ["string"],
  "photo": "string"
}
```

**Response:**
```json
{
  "message": "Meal box updated successfully",
  "mealBox": {
    "id": "string",
    "name": "string",
    "description": "string",
    "price": "number",
    "isVeg": true,
    "dishes": [
      {
        "menuItem": {
          "id": "string",
          "name": "string",
          "description": "string",
          "price": "number",
          "isVeg": true,
          "photo": "string"
        },
        "quantity": "number"
      }
    ],
    "tags": ["string"],
    "photo": "string"
  }
}
```

#### Delete Meal Box
**Endpoint:** `DELETE /chefs/:id/meal-boxes/:mealBoxId`

**Description:** Deletes a meal box.

**Response:**
```json
{
  "message": "Meal box deleted successfully"
}
```

---

### 6. Combo Management

#### Add Combo
**Endpoint:** `POST /chefs/:id/combo`

**Description:** Adds a new combo to a chef's menu.

**Request Body:**
```json
{
  "name": "string",
  "price": "number",
  "items": [
    {
      "menuItemId": "string",
      "quantity": "number"
    }
  ],
  "photo": "string"
}
```

**Response:**
```json
{
  "message": "Combo added successfully",
  "combo": {
    "id": "string",
    "name": "string",
    "price": "number",
    "isVeg": true,
    "items": [
      {
        "menuItemId": "string",
        "name": "string",
        "quantity": "number",
        "price": "number",
        "isVeg": true,
        "photo": "string",
        "tags": ["string"],
        "keyIngredients": ["string"]
      }
    ],
    "photo": "string"
  }
}
```

#### Get Combos
**Endpoint:** `GET /chefs/:id/combos`

**Description:** Fetches all active combos for a chef.

**Response:**
```json
{
  "message": "Success",
  "data": [
    {
      "id": "string",
      "name": "string",
      "description": "string",
      "price": "number",
      "isVeg": true,
      "items": [
        {
          "menuItemId": "string",
          "name": "string",
          "quantity": "number",
          "price": "number",
          "isVeg": true,
          "photo": "string",
          "tags": ["string"],
          "keyIngredients": ["string"]
        }
      ],
      "photo": "string"
    }
  ]
}
```

#### Update Combo
**Endpoint:** `PUT /chefs/:id/combos/:comboId`

**Description:** Updates an existing combo.

**Request Body:**
```json
{
  "name": "string",
  "price": "number",
  "items": [
    {
      "menuItemId": "string",
      "quantity": "number"
    }
  ],
  "photo": "string"
}
```

**Response:**
```json
{
  "message": "Combo updated successfully",
  "combo": {
    "id": "string",
    "name": "string",
    "price": "number",
    "isVeg": true,
    "items": [
      {
        "menuItemId": "string",
        "name": "string",
        "quantity": "number",
        "price": "number",
        "isVeg": true,
        "photo": "string",
        "tags": ["string"],
        "keyIngredients": ["string"]
      }
    ],
    "photo": "string"
  }
}
```

#### Delete Combo
**Endpoint:** `DELETE /chefs/:id/combos/:comboId`

**Description:** Soft deletes a combo by setting its `isActive` field to `false`.

**Response:**
```json
{
  "message": "Combo deleted successfully"
}
```

---

## Notes
- Ensure all required fields are provided in the request body.
- Validate chef and menu item existence before performing operations.
- Handle errors gracefully and return appropriate status codes.

---

This guide should help you integrate the Chef API seamlessly into the Chef UI. For further assistance, feel free to reach out to the backend team.
