shader_type canvas_item;

// Upgraded 270p Bright Fairytale 3D-to-Pixel Post-Process Shader (Godot 4.8 GL Compatibility safe)
uniform bool enable_pixel_fx = true;
uniform float color_levels : hint_range(8.0, 32.0) = 16.0;
uniform float edge_threshold : hint_range(0.05, 0.5) = 0.14;
uniform vec4 outline_color : source_color = vec4(0.165, 0.122, 0.220, 1.0);
uniform vec4 shadow_tint : source_color = vec4(0.26, 0.23, 0.47, 1.0);
uniform vec4 highlight_tint : source_color = vec4(1.0, 0.96, 0.80, 1.0);

float luma(vec3 c) {
	return dot(c, vec3(0.299, 0.587, 0.114));
}

void fragment() {
	vec4 tex = texture(TEXTURE, UV);
	if (!enable_pixel_fx) {
		COLOR = tex;
	} else {
		vec3 col = clamp(tex.rgb, vec3(0.0), vec3(1.0));
		vec2 px = TEXTURE_PIXEL_SIZE;
		vec3 cL = clamp(texture(TEXTURE, UV + vec2(-px.x, 0.0)).rgb, vec3(0.0), vec3(1.0));
		vec3 cR = clamp(texture(TEXTURE, UV + vec2(px.x, 0.0)).rgb, vec3(0.0), vec3(1.0));
		vec3 cU = clamp(texture(TEXTURE, UV + vec2(0.0, -px.y)).rgb, vec3(0.0), vec3(1.0));
		vec3 cD = clamp(texture(TEXTURE, UV + vec2(0.0, px.y)).rgb, vec3(0.0), vec3(1.0));

		float lumC = luma(col);
		float edge = max(
			max(abs(lumC - luma(cL)), abs(lumC - luma(cR))),
			max(abs(lumC - luma(cU)), abs(lumC - luma(cD)))
		);
		float outline = smoothstep(edge_threshold, edge_threshold + 0.13, edge);
		float bevel = smoothstep(0.09, 0.22, max(lumC - luma(cU), lumC - luma(cL))) * (1.0 - outline);

		// Storybook 3-band cel color harmony: cool-lavender shadows + sunlit warm highlights
		float shadow_mask = 1.0 - smoothstep(0.12, 0.44, lumC);
		float hi_mask = smoothstep(0.62, 0.92, lumC);
		vec3 tinted = mix(col, col * mix(vec3(1.0), shadow_tint.rgb * 1.45, 0.35), shadow_mask * 0.4);
		tinted = mix(tinted, mix(tinted, highlight_tint.rgb, 0.22), hi_mask * 0.48);

		vec3 quant = floor(clamp(tinted, vec3(0.0), vec3(1.0)) * color_levels + 0.5) / color_levels;
		float g = luma(quant);
		quant = clamp(mix(vec3(g), quant, 1.12), vec3(0.0), vec3(1.0));
		quant = mix(quant, clamp(quant + vec3(0.11, 0.10, 0.06), vec3(0.0), vec3(1.0)), bevel * 0.4);

		vec3 final_col = mix(quant, mix(outline_color.rgb, quant * 0.3, 0.35), outline * 0.65);
		COLOR = vec4(final_col, tex.a);
	}
}
