# GitHub Copilot Instructions for Naanly Backend Development

## Design Implementation Guidelines

### Figma Design Compliance

1. **Strict Adherence to Figma Designs**: All implementations MUST exactly match the shared Figma designs. No deviations are permitted unless explicitly approved.

2. **Component Properties**: Use the exact properties (dimensions, spacing, colors, typography, etc.) as defined in the Figma designs.

3. **Data Models**: Implement data models exactly as represented in the Figma designs. Field names, types, and relationships should match precisely.

4. **Field Names and Properties**: Use the exact field names, labels, and properties as shown in the designs.

5. **API Endpoints**: Structure API endpoints to support the exact data flow demonstrated in the Figma designs.

### Implementation Process

1. **Design Verification**: Before implementation, verify you have access to the latest version of the Figma designs shared in chat.

2. **Design Measurement**: Use Figma's inspection tools to extract exact values for all properties.

3. **Component Mapping**: Map each Figma component to corresponding code components before implementation.

4. **Review Against Design**: After implementation, compare the result with the Figma design to ensure pixel-perfect matching.

### Common Pitfalls to Avoid

1. **Approximation**: Do not approximate values; use exact measurements from Figma.

2. **Adding Fields**: Do not add fields or properties not present in the design.

3. **Removing Fields**: Do not remove any fields or properties present in the design.

4. **Altering Relationships**: Do not change the relationships between components or data models.

## Design Communication

When discussing implementation with Copilot:
1. Always reference specific Figma frames/components
2. Provide links to the specific Figma design elements being implemented
3. Ask for guidance on exact implementation of complex design patterns

Remember: The Figma design is the source of truth for all implementation decisions.