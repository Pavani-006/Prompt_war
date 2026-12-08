export const ITEM_CATEGORIES = [
  'Electronics',
  'Wallet & ID',
  'Keys',
  'Bags & Backpacks',
  'Jewelry & Watches',
  'Documents & Books',
  'Clothing & Accessories',
  'Other',
];

export const CAMPUS_LOCATIONS = [
  'Main Library — 2nd Floor Study Hall',
  'Student Union Cafeteria',
  'Engineering Block B — Lab Corridor',
  'Central Bus Transit Stop',
  'Sports Complex & Gym',
  'Auditorium Lobby',
  'Science Quad Courtyard',
  'Parking Lot C',
];

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export function validateImageFile(file) {
  if (!file) {
    return null;
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported image format. Please upload a JPG, PNG, or WebP image.';
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'Image exceeds the 5 MB size limit.';
  }
  if (file.size === 0) {
    return 'Uploaded image file is empty.';
  }
  return null;
}

export function validateReportForm(values, imageFile, reportType) {
  const errors = {};

  if (!values.item_name || values.item_name.trim().length < 2) {
    errors.item_name = 'Item name must be at least 2 characters.';
  }
  if (!values.category || !ITEM_CATEGORIES.includes(values.category)) {
    errors.category = 'Please select a valid category.';
  }
  if (!values.description || values.description.trim().length < 10) {
    errors.description = 'Please provide at least 10 characters describing the item.';
  }
  if (!values.color || values.color.trim().length < 2) {
    errors.color = 'Please specify the primary color(s).';
  }
  if (!values.identifying_characteristics || values.identifying_characteristics.trim().length < 4) {
    errors.identifying_characteristics = 'Provide visible marks, stickers, brand, or traits.';
  }
  if (!values.location || values.location.trim().length < 3) {
    errors.location = 'Please enter or select the location.';
  }
  if (!values.event_datetime) {
    errors.event_datetime = 'Please specify the date and approximate time.';
  } else {
    const parsed = new Date(values.event_datetime);
    if (Number.isNaN(parsed.getTime())) {
      errors.event_datetime = 'Invalid date/time format.';
    }
  }
  if (!values.contact_name || values.contact_name.trim().length < 2) {
    errors.contact_name = 'Contact name is required.';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!values.contact_email || !emailRegex.test(values.contact_email.trim())) {
    errors.contact_email = 'Enter a valid email address.';
  }
  if (values.contact_phone && values.contact_phone.trim().length > 0) {
    const digits = values.contact_phone.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) {
      errors.contact_phone = 'Enter a valid phone number (7–15 digits).';
    }
  }

  if (reportType === 'found' && !imageFile) {
    errors.image = 'An item photo is required when reporting a found item.';
  } else if (imageFile) {
    const imgErr = validateImageFile(imageFile);
    if (imgErr) errors.image = imgErr;
  }

  return errors;
}
