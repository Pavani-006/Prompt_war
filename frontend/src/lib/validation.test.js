import { describe, it, expect } from 'vitest';
import { validateImageFile, validateReportForm } from './validation';

describe('Frontend Report Validation', () => {
  const validPayload = {
    item_name: 'Sony WH-1000XM5 Headphones',
    category: 'Electronics',
    description: 'Matte black noise-cancelling headphones inside a dark gray fabric case.',
    color: 'Black',
    identifying_characteristics: 'Tiny scratch near right hinge',
    location: 'Main Library — 2nd Floor Study Hall',
    event_datetime: '2026-12-07T14:30',
    contact_name: 'Alex Rivera',
    contact_email: 'alex@campus.edu',
    contact_phone: '555-234-5678',
  };

  it('accepts valid lost item report without image', () => {
    const errors = validateReportForm(validPayload, null, 'lost');
    expect(errors).toEqual({});
  });

  it('requires image for found item report', () => {
    const errors = validateReportForm(validPayload, null, 'found');
    expect(errors.image).toBeTruthy();
  });

  it('rejects unsupported image mime types and oversized files', () => {
    const badMime = { type: 'application/pdf', size: 1024 };
    expect(validateImageFile(badMime)).toMatch(/Unsupported image format/i);

    const tooBig = { type: 'image/png', size: 6 * 1024 * 1024 };
    expect(validateImageFile(tooBig)).toMatch(/5 MB/i);

    const validPng = { type: 'image/png', size: 2048 };
    expect(validateImageFile(validPng)).toBeNull();
  });

  it('rejects invalid email and short description', () => {
    const errors = validateReportForm(
      { ...validPayload, description: 'short', contact_email: 'not-an-email' },
      null,
      'lost'
    );
    expect(errors.description).toBeTruthy();
    expect(errors.contact_email).toBeTruthy();
  });
});
