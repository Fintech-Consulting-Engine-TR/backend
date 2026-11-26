# ER-діаграма

Побудована за `prisma/schema.prisma`. Назви полів — як у моделях Prisma.
Ролі — це enum `Role` (`admin`, `user`) у полі `User.role`, окремої таблиці немає.

```mermaid
erDiagram
    User {
        uuid id PK
        string email UK
        string password_hash
        Role role "admin | user"
        datetime created_at
    }
    Company {
        uuid id PK
        string name
        string industry "optional"
        string website "optional"
        json custom "значення кастомних колонок"
        uuid createdById FK "optional"
        uuid responsibleUserId FK "optional"
        datetime createdAt
        datetime updatedAt
    }
    Contact {
        uuid id PK
        uuid companyId FK
        string full_name
        string firstName "optional"
        string lastName "optional"
        string position "optional"
        string email UK "optional"
        string phone "optional"
        json custom
        uuid createdById FK "optional"
        uuid responsibleUserId FK "optional"
        datetime createdAt
        datetime updatedAt
    }
    CustomColumnDefinition {
        uuid id PK
        CustomColumnEntity entity "company"
        string name "унікальна без урахування регістру"
        CustomColumnType type "text | number | date | status"
        json options "optional, лише status"
        int position
        uuid createdById FK "optional"
        datetime createdAt
    }

    User |o--o{ Company : "створив"
    User |o--o{ Company : "відповідальний"
    User |o--o{ Contact : "створив"
    User |o--o{ Contact : "відповідальний"
    User |o--o{ CustomColumnDefinition : "створив"
    Company ||--o{ Contact : "має"
    Company }o..o{ CustomColumnDefinition : "custom[id колонки]"
```

Пунктирний звʼязок логічний: зовнішнього ключа немає, ключі JSON у `Company.custom`
дорівнюють `CustomColumnDefinition.id`. Деталі — у [custom-columns.md](custom-columns.md).

Видалення: компанію з контактами та користувача, на якого посилаються компанії чи контакти,
видалити не можна (`RESTRICT`). Якщо видалити автора колонки, `createdById` стає `NULL`.
