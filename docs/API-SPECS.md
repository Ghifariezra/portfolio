# Flokas API Specifications

Dokumentasi ini berisi detail spesifikasi API untuk Flokas Portfolio berdasarkan arsitektur Hono Serverless, Zod schemas, dan standar custom `AppResponse`.

## Global Headers
- `Authorization`: `Bearer <token>` (Dibutuhkan untuk seluruh endpoint mutasi, kecuali login dan contact form).
- `Content-Type`: `application/json`

## Standard Response Format
Sesuai rancangan `lib/core/response.ts` dan pattern backend:
**Success (200/201):**
```json
{
  "success": true,
  "data": { ... } 
}
```
**Error (400/401/403/404/500):**
```json
{
  "success": false,
  "error": "Error message details here" 
}
```

---

## 1. User (`/api/v1/user`)

### POST `/api/v1/user/login` (Public)
Digunakan untuk mengautentikasi owner.
- **Request Body**:
  ```json
  {
    "email": "user@example.com",
    "password": "secretpassword"
  }
  ```
- **Response** (200 OK):
  ```json
  {
    "success": true,
    "data": { "token": "jwt.token.string" }
  }
  ```

### PUT `/api/v1/user`
Upsert profil user.
- **Request Body (`UpsertUserSchema`)**:
  ```json
  {
    "username": "string (min 3 chars)",
    "email": "string (valid email)",
    "role": "string (default: 'user')",
    "about_me": "string (optional)",
    "fullname": "string (optional)",
    "image": "string (valid URL) (optional)",
    "cv_url": "string (valid URL) (optional)",
    "linkedin": "string (valid URL) (optional)",
    "github": "string (valid URL) (optional)"
  }
  ```

---

## 2. Projects (`/api/v1/projects`)

### PUT `/api/v1/projects`
Upsert data project.
- **Request Body (`UpsertProjectSchema`)**:
  ```json
  {
    "id": "uuid (optional for create, required for update)",
    "user_id": "uuid",
    "title": "string (min 1 char)",
    "slug": "string (min 1 char)",
    "category_id": "uuid (optional)",
    "description": "string (optional)",
    "content": "string (optional)",
    "image": "string (valid URL) (optional)",
    "status": "string (default: 'Individual')",
    "progress": "number (0-100)",
    "embed_url": "string (valid URL) (optional)",
    "embed_type": "string (optional)"
  }
  ```

### DELETE `/api/v1/projects/:id`
Menghapus project berdasarkan UUID.

### POST `/api/v1/projects/assign-tags`
Menetapkan tag ke sebuah project.
- **Request Body (`AssignTagsSchema`)**:
  ```json
  {
    "resource_id": "uuid (Mewakili Project ID)",
    "tag_ids": ["uuid", "uuid"]
  }
  ```

### POST `/api/v1/projects/assign-collaborators`
Menetapkan collaborator ke sebuah project.
- **Request Body (`AssignCollaboratorsSchema`)**:
  ```json
  {
    "project_id": "uuid",
    "collaborator_ids": ["uuid", "uuid"]
  }
  ```

---

## 3. Blogs (`/api/v1/blogs`)

### PUT `/api/v1/blogs`
Upsert data blog post.
- **Request Body (`UpsertBlogSchema`)**:
  ```json
  {
    "id": "uuid (optional)",
    "user_id": "uuid",
    "title": "string (min 1)",
    "slug": "string (min 1)",
    "description": "string (optional)",
    "content": "string (optional)",
    "image": "string (valid URL) (optional)",
    "type_language": "string (optional)",
    "progress": "number (0-100)",
    "embed_url": "string (valid URL) (optional)",
    "embed_type": "string (optional)"
  }
  ```

### DELETE `/api/v1/blogs/:id`
Menghapus blog post berdasarkan UUID.

### POST `/api/v1/blogs/assign-tags`
Menetapkan tag ke artikel blog.
- **Request Body (`AssignTagsSchema`)**:
  ```json
  {
    "resource_id": "uuid (Mewakili Blog ID)",
    "tag_ids": ["uuid"]
  }
  ```

---

## 4. Schedules (`/api/v1/schedules`)

### PUT `/api/v1/schedules`
Upsert schedule/agenda konten (Blog / Project). Harus menetapkan `blog_id` ATAU `project_id`, tidak bisa keduanya.
- **Request Body (`UpsertScheduleSchema`)**:
  ```json
  {
    "publish_status": "draft | published | scheduled | archived",
    "blog_id": "uuid (optional)",
    "project_id": "uuid (optional)",
    "publish_date": "YYYY-MM-DD (optional)",
    "scheduled_at": "ISO 8601 string (optional)"
  }
  ```

### DELETE `/api/v1/schedules/:id`
Menghapus schedule berdasarkan UUID.

---

## 5. Taxonomies (`/api/v1/taxonomies`)

### PUT `/api/v1/taxonomies/tags`
Upsert Tag.
- **Request Body (`UpsertTagSchema`)**:
  ```json
  {
    "id": "uuid (optional)",
    "name": "string (min 1)",
    "slug": "string (min 1)"
  }
  ```

### DELETE `/api/v1/taxonomies/tags/:id`
Hapus Tag (UUID).

### PUT `/api/v1/taxonomies/categories`
Upsert Category.
- **Request Body (`UpsertCategorySchema`)**:
  ```json
  {
    "id": "uuid (optional)",
    "name": "string (min 1)",
    "slug": "string (min 1)"
  }
  ```

### DELETE `/api/v1/taxonomies/categories/:id`
Hapus Category (UUID).

---

## 6. Locks (`/api/v1/locks`)

### POST `/api/v1/locks/lock`
Mengunci sebuah resource agar tidak bisa diedit secara bersamaan. Hanya berlaku untuk satu dari (`blog_id` ATAU `project_id`).
- **Request Body (`LockContentSchema`)**:
  ```json
  {
    "locked_by": "uuid (ID user/kolaborator)",
    "blog_id": "uuid (optional)",
    "project_id": "uuid (optional)"
  }
  ```

### POST `/api/v1/locks/unlock`
Membuka kunci resource.
- **Request Body (`UnlockContentSchema`)**:
  ```json
  {
    "blog_id": "uuid (optional)",
    "project_id": "uuid (optional)"
  }
  ```

---

## 7. Resume (`/api/v1/resume`)

### PUT `/api/v1/resume/skills`
Upsert keahlian (Skill).
- **Request Body (`UpsertSkillSchema`)**:
  ```json
  {
    "id": "uuid (optional)",
    "user_id": "uuid",
    "name": "string (min 1)",
    "type_skill": "string (min 1)",
    "image": "string (valid URL) (optional)"
  }
  ```

### DELETE `/api/v1/resume/skills/:id`
Hapus keahlian.

### PUT `/api/v1/resume/certificates`
Upsert sertifikat.
- **Request Body (`UpsertCertificateSchema`)**:
  ```json
  {
    "id": "uuid (optional)",
    "user_id": "uuid",
    "name": "string (min 1)",
    "type_certified": "string (min 1)",
    "image": "string (valid URL) (optional)"
  }
  ```

### DELETE `/api/v1/resume/certificates/:id`
Hapus sertifikat.

---

## 8. Collaborators (`/api/v1/collaborators`)

### PUT `/api/v1/collaborators`
Upsert collaborator profil.
- **Request Body (`UpsertCollaboratorSchema`)**:
  ```json
  {
    "id": "uuid (optional)",
    "name": "string (min 1)",
    "role": "string (optional)"
  }
  ```

### DELETE `/api/v1/collaborators/:id`
Hapus collaborator.

### PUT `/api/v1/collaborators/links`
Upsert link platform socmed collaborator.
- **Request Body (`UpsertCollaboratorLinkSchema`)**:
  ```json
  {
    "id": "uuid (optional)",
    "collaborator_id": "uuid",
    "platform": "string (min 1)",
    "url": "string (valid URL)"
  }
  ```

### DELETE `/api/v1/collaborators/links/:id`
Hapus link socmed collaborator.

---

## 9. Messages (`/api/v1/messages`)

### PUT `/api/v1/messages` (Public)
Kirim pesan melalui form public portofolio.
- **Request Body (`UpsertMessageSchema`)**:
  ```json
  {
    "id": "uuid (optional)",
    "user_id": "uuid",
    "name": "string (min 1)",
    "email": "string (format email valid)",
    "message": "string (min 1)",
    "phone_number": "string (optional)",
    "status": "unread | read | replied (default: 'unread')"
  }
  ```

### DELETE `/api/v1/messages/:id`
Hapus pesan masuk.

---

## 10. Batch Jobs (`/api/v1/batch-jobs`)

### PUT `/api/v1/batch-jobs`
Membuat atau memperbarui status background job.
- **Request Body (`UpsertBatchJobSchema`)**:
  ```json
  {
    "id": "uuid (optional)",
    "entity_type": "project | blog",
    "entity_id": "uuid",
    "action": "publish | archive | draft",
    "scheduled_at": "ISO 8601 string",
    "status": "pending | success | failed (default: 'pending')",
    "executed_at": "ISO 8601 string (optional)",
    "error_message": "string (optional)",
    "created_by": "uuid (optional)"
  }
  ```

### DELETE `/api/v1/batch-jobs/:id`
Hapus background job record.
