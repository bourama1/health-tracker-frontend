/** sx for a label with a coloured dot, so that the text itself stays readable. */
export const dotBefore = (color) => ({
  '&::before': {
    content: '""',
    display: 'inline-block',
    width: 8,
    height: 8,
    mr: 0.5,
    borderRadius: '50%',
    bgcolor: color,
  },
});
