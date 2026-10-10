# Connect Chat

Build a Production-Ready Real-Time Messaging Web Application

Create a production-ready, fully functional, modern messaging web application similar to WhatsApp Web. This is not a prototype or demo. Generate clean, scalable, maintainable code using best practices.

Tech Stack

Frontend: Modern React with TypeScript

Backend: Supabase

Authentication: Supabase Auth

Database: Supabase PostgreSQL

Realtime: Supabase Realtime

File Storage: Supabase Storage

Responsive Design

Dark Theme

The application is already connected to Supabase. Do not use mock data, fake APIs, or local storage for application data. Persist everything in Supabase.

Authentication

Implement a complete authentication system.

Features:

Sign Up

Login

Logout

Secure authentication using Supabase Auth

Proper session management

Automatic login persistence

Redirect authenticated users appropriately

Redirect unauthenticated users to Login

User Profiles

Each user should have:

Unique ID

Display Name

Unique Username

Profile Picture (DP)

Created Date

Requirements:

Username must be unique.

Username cannot be duplicated.

Users should be searchable using username.

Profile pictures must be stored in Supabase Storage.

Users can:

Upload DP

Change DP

Remove DP

Crop image before uploading if possible.

Compress images automatically for better performance.

Display profile pictures in:

Chat list

Search results

Chat header

User profile

Clicking a profile picture should open it in a larger preview.

Search Users

Create a search page.

Requirements:

Search by username.

Partial username matching.

Fast search.

Display:

Profile Picture

Display Name

Username

Clicking a user starts a conversation.

If a conversation already exists between two users, open it instead of creating another one.

Only one private conversation should exist between two users.

Chat System

Implement one-to-one private messaging.

Requirements:

Real-time messaging using Supabase Realtime.

Instant message delivery.

No page refresh required.

Smooth messaging experience.

Message Bubble contains:

Message text

Timestamp

Sender

Read status

Messages should be ordered chronologically.

Newest message appears at the bottom.

Automatically scroll to newest message.

Chat List

Display:

User profile picture

Display name

Username

Last message

Timestamp of last message

Unread message count

Sort conversations by latest activity.

Message Features

Implement:

Send message

Edit own message

Delete own message

Delete for everyone

Copy message

Reply to message

Emoji picker

Replies should display the referenced message above the new message.

Message Reactions

Allow users to react to any message.

Support reactions like:

👍

❤️

😂

😮

😢

🙏

🔥

Only one reaction per user on each message.

Display total reactions below each message.

Users can change or remove their reaction.

Read Receipts

Support:

✓ Sent

✓✓ Delivered

✓✓ Read

Read status updates automatically.

Typing Experience

Send messages by:

Press Enter

Click Send button

Shift + Enter should create a new line.

User Interface

Design inspired by modern messaging applications.

Requirements:

Modern

Clean

Minimal

Professional

Rounded message bubbles

Beautiful spacing

Soft shadows

Smooth animations

Dark Theme

Excellent typography

Professional color palette

Fast loading

Responsive Design

The application must be fully responsive.

Desktop:

Left Sidebar

Right Chat Window

Mobile:

Chat list screen

Chat screen

Back button

Full-screen chat experience

Tablet:

Responsive layout.

The experience must be excellent on:

Mobile

Tablet

Laptop

Desktop

Messages sent from mobile should instantly appear on desktop.

Messages sent from desktop should instantly appear on mobile.

No refresh should ever be required.

Profile Page

Users can:

Change display name

Change username

Upload profile picture

Remove profile picture

Logout

Database

Create proper Supabase tables including relationships.

Suggested structure:

profiles

conversations

conversation_members

messages

message_reactions

Use foreign keys.

Use indexes where appropriate.

Implement proper normalization.

Security

Implement Row Level Security (RLS).

Users must:

Read only conversations they belong to.

Send messages only in their conversations.

Edit only their own messages.

Delete only their own messages.

Upload only their own profile picture.

Secure every table properly.

Performance

Optimize for:

Fast loading

Realtime updates

Efficient database queries

Image optimization

Lazy loading where appropriate

Minimal unnecessary re-rendering

Error Handling

Handle:

Invalid login

Duplicate username

Upload failures

Network issues

Realtime reconnection

Database errors

Display user-friendly error messages.

Final Goal

The finished application should feel like a polished, production-ready messaging platform with:

Authentication

Unique usernames

Search by username

Profile pictures (DP)

One-to-one private conversations

Real-time messaging

Reply to messages

Message reactions

Edit/Delete messages

Read receipts

Emoji picker

Responsive design

Modern dark UI

Secure Supabase backend

Proper database schema

Row Level Security

Generate complete production-quality code, database schema, Supabase integration, and all necessary components so the application is immediately usable after deployment.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://x8pulse.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/9c1b2495-e3fe-47fe-b8cb-7adf5f07f58c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
