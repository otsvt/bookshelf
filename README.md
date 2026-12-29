# Bookshelf

Personal bookshelf with drag-and-drop reading lists, catalog search and illustrated covers.

[bookshelf.otsvt.workers.dev](https://bookshelf.otsvt.workers.dev)

![Bookshelf preview](public/preview.jpg)

## About

Bookshelf is a personal reading tracker built around a single page.

Books live in three bands: Reading, Want to read and Finished. The same shelf can be narrowed down by genre or author, and a book opens in a panel that slides in from the right. New books come from online catalogs together with their cover, description and genre, and books without a cover get one drawn for them. Everything is stored in the browser and works without an account. Signing in with Google is optional and keeps the same shelf on several devices.

## Features

- drag and drop between reading lists
- genre and author filters, search across the shelf
- book search in FantLab, Open Library and Google Books
- manual book cards with generated covers
- optional sync between devices through a Google account
- saving the shelf to a file and loading it back
- English / Russian interface

## Tech Stack

- Vue 3
- TypeScript
- Vite
- Tailwind CSS
- IndexedDB
- Cloudflare Workers and D1
