/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import * as PIXI from "pixi.js";
import bwipjs from 'bwip-js';
import { createPlatformCanvas } from './canvas';
import { decimalToHexColor, hexColorToSignedNumber, pixelToInch, inchToMillimeter } from "./convert";
import CardHelper from './helpers';

const fingerimg = "data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiA/PjwhRE9DVFlQRSBzdmcgIFBVQkxJQyAnLS8vVzNDLy9EVEQgU1ZHIDEuMS8vRU4nICAnaHR0cDovL3d3dy53My5vcmcvR3JhcGhpY3MvU1ZHLzEuMS9EVEQvc3ZnMTEuZHRkJz48c3ZnIGVuYWJsZS1iYWNrZ3JvdW5kPSJuZXcgMCAwIDI4My40NiAyODMuNDYiIGhlaWdodD0iNTEycHgiIGlkPSJMYXllcl8xIiB2ZXJzaW9uPSIxLjEiIHZpZXdCb3g9IjAgMCAyODMuNDYgMjgzLjQ2IiB3aWR0aD0iNTEycHgiIHhtbDpzcGFjZT0icHJlc2VydmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiPjxnPjxnPjxwYXRoIGQ9Ik0yMi44NTUsODEuMDg3ICAgIEM5LjU0MywxMDcuMDgyLDQuNjEsMTM3LjU5NiwxMC44MzIsMTY4LjQ1MSIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1taXRlcmxpbWl0PSIxMCIgc3Ryb2tlLXdpZHRoPSI4Ii8+PHBhdGggZD0iTTIwMC44NzUsMjEuODM1ICAgIGMtMjUuNTQzLTEyLjUzOC01NS4yNzEtMTcuMDYtODUuMzIxLTExLjAwMWMtMzQuMTM2LDYuODgyLTYyLjU5MywyNi4xODctODEuNjE4LDUyLjI1NyIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1taXRlcmxpbWl0PSIxMCIgc3Ryb2tlLXdpZHRoPSI4Ii8+PHBhdGggZD0iTTI3My4xNjQsMTE1LjU1NSAgICBjLTcuMDYtMzUuMDEzLTI3LjE4OS02NC4wNTYtNTQuMjg1LTgzLjA3IiBmaWxsPSJub25lIiBzdHJva2U9IiMwMDAwMDAiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLW1pdGVybGltaXQ9IjEwIiBzdHJva2Utd2lkdGg9IjgiLz48L2c+PC9nPjxnPjxnPjxwYXRoIGQ9Ik0yNzUuODc3LDE0NC42OTUgICAgYzAuMTg0LTkuNTk0LTAuNjY2LTE5LjM1Ny0yLjY0MS0yOS4xNTQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0xMC45MDQsMTY4LjQzOCAgICBjMC4zODgsMS45MjEsMC44MTQsMy44MjQsMS4yNzksNS43MDkiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjwvZz48L2c+PHBhdGggZD0iTTEwNy40NTQsMjcxLjI5ICBjMjkuOTc3LTM0LjExOSw0NC4yNDktODEuMzQsMzQuNTc5LTEyOS4yOTQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0xMTkuMTc2LDIyMC4zMzggIGMtNi41NTUsMTYuNzk4LTE2LjQ0MywzMi4xMzEtMjkuMDIsNDUuMDI2IiBmaWxsPSJub25lIiBzdHJva2U9IiMwMDAwMDAiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLW1pdGVybGltaXQ9IjEwIiBzdHJva2Utd2lkdGg9IjgiLz48cGF0aCBkPSJNMTI2LjE4NywyNzQuODk2ICBjMjkuMDUxLTM3LjE3NSw0Mi4zMDItODYuMzMzLDMyLjI0NS0xMzYuMjA1bDAuMDUyLTAuMDE3Yy0xLjgzNi05LjEwNC0xMC43MDMtMTQuOTk2LTE5LjgwNy0xMy4xNiAgYy05LjEwMywxLjgzNi0xNC45OTQsMTAuNzAzLTEzLjE1OSwxOS44MDhsMC4xMTktMC4wMmMzLjc0NiwxOC41ODEsMy40NSwzNy4wNC0wLjI4NCw1NC40NjUiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0xMTAuNTEsMTU2LjE0NCAgYzUuMjQ1LDM4LjcwMS05LjIxNSw3Ni4wODItMzYuMTYyLDEwMS4yOTMiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0xNzguNDk0LDE3MS40MzQgIGMtMC4wMzMtMTEuODktMS4yMjctMjMuOTUtMy42NjYtMzYuMDQ5bDAuMDM3LTAuMDE0Yy0zLjY1OS0xOC4xNTItMjEuMzQtMjkuOTAxLTM5LjQ5Mi0yNi4yNCAgYy0xMy41NTksMi43MzQtMjMuNTQ2LDEzLjI5Mi0yNi4yMDMsMjYuMDI3IiBmaWxsPSJub25lIiBzdHJva2U9IiMwMDAwMDAiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLW1pdGVybGltaXQ9IjEwIiBzdHJva2Utd2lkdGg9IjgiLz48cGF0aCBkPSJNMTQ2LjI3MywyNzUuNzQ4ICBjMTYuNzQ0LTI0LjQ2OSwyNy42MDYtNTIuOTM5LDMxLjA0NS04My4wOTgiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0xNDUuOTMsOTEuODk4ICBjLTQuNTI5LTAuMzUzLTkuMTg0LTAuMDkzLTEzLjg1OSwwLjg1Yy0yNy4yMDEsNS40ODUtNDQuODA1LDMxLjk3OS0zOS4zMiw1OS4xODJsMC4wOTQtMC4wMTYgIGM3LjQxOCwzNi43OTItNi4yOTMsNzIuOTM4LTMyLjc3OSw5NS44NzYiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0xNjcuNjA4LDI3My4zMjQgIGMyNC4xMDgtNDEuMDk4LDMzLjc3Ni05MC44NjcsMjMuNjE3LTE0MS4yNDZsMC4wMjQtMC4wMWMtMy4wMjMtMTQuOTg4LTEyLjQyNC0yNy4wNjMtMjQuODA3LTMzLjk2NyIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwMDAwIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1taXRlcmxpbWl0PSIxMCIgc3Ryb2tlLXdpZHRoPSI4Ii8+PHBhdGggZD0iTTcyLjQ1NywyMDEuOTkyICBjLTUuMjI4LDEzLjQ2MS0xMy44NzcsMjUuNDIyLTI1LjA5NSwzNC42MTEiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0yMDkuMDg0LDIwNy4wNiAgYzQuMTYyLTI1LjI2NiwzLjktNTEuNjk3LTEuNDYxLTc4LjI4N2wwLjAxLTAuMDA3Yy03LjMxLTM2LjI1LTQyLjYxNy01OS43MDktNzguODY1LTUyLjRjLTM2LjI1LDcuMzEtNTkuNzEsNDIuNjE4LTUyLjQsNzguODY5ICBsMC4wNzgtMC4wMTZjMS43MzYsOC42MSwyLjA4NCwxNy4xNzgsMS4xOTcsMjUuNDciIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0xOTAuMDA2LDI2Ni45MDkgIGM2LjA2OC0xMi40NTYsMTAuOTY3LTI1LjUyLDE0LjU4Mi0zOS4wMjEiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0yMDkuNjY2LDkyLjc1OCAgYzYuODgzLDkuNDQ3LDExLjg4NywyMC40OTYsMTQuMzUsMzIuNzA1bDAuMDA1LDAuMDA0YzkuMDk1LDQ1LjEwNCw0LjU2Myw4OS43ODktMTAuNzQ0LDEyOS44MDYiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0xMDcuMDcsNjUuOTUyICBjNS43Ni0yLjY0LDExLjkxMy00LjY2MywxOC4zOTMtNS45NjljMjUuNjA5LTUuMTYzLDUwLjg0MiwxLjk2Miw2OS41ODgsMTcuMzE1IiBmaWxsPSJub25lIiBzdHJva2U9IiMwMDAwMDAiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLW1pdGVybGltaXQ9IjEwIiBzdHJva2Utd2lkdGg9IjgiLz48cGF0aCBkPSJNMzYuMjc1LDIyNC4wNSAgYzE4LjkwMi0xNS4xODUsMjguODk2LTQwLjExOCwyMy43NzEtNjUuNTI0bC0wLjA2MywwLjAxNGMtNi4zNjYtMzEuNTY3LDUuOTQtNjIuNTYyLDI5LjMxNS04MS41NDQiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik00MS42ODQsMTQ1Ljk3NiAgYzAuMjE1LDUuMjUsMC44NDQsMTAuNTUyLDEuOTE2LDE1Ljg2N2wwLjA1MS0wLjAxM2MzLjc1MiwxOC42MDctMy4yOTUsMzYuODgxLTE2LjgyMSw0OC4zNDMiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0yNDIuNjksMTM1LjE1NiAgYy0wLjY0Mi00LjMyNi0xLjM5OS04LjY1OC0yLjI3Mi0xMi45OTRsLTAuMDItMC4wMDFDMjI5LjQ0LDY3LjgxMywxNzYuNTA2LDMyLjY0MywxMjIuMTYsNDMuNiAgYy00MS43NjUsOC40MjItNzIuMjA3LDQxLjYzNS03OS4wODgsODEuMjI5IiBmaWxsPSJub25lIiBzdHJva2U9IiMwMDAwMDAiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLW1pdGVybGltaXQ9IjEwIiBzdHJva2Utd2lkdGg9IjgiLz48cGF0aCBkPSJNMjM2Ljk4MywyMzYuMjU4ICBjNi44MjYtMjUuNjAzLDkuNjY0LTUyLjU2NCw3LjkzMS04MC4wMjkiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzAwMDAwMCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbWl0ZXJsaW1pdD0iMTAiIHN0cm9rZS13aWR0aD0iOCIvPjxwYXRoIGQ9Ik0xNTcuNjg4LDI1LjkzMSAgYy0xMi41OTItMS43MDEtMjUuNjc1LTEuMzY2LTM4LjgzLDEuMjg3QzU1LjQ2MSw0MCwxNC40MzIsMTAxLjc1LDI3LjIxNSwxNjUuMTQ2bDAuMDM5LTAuMDFjMi4yMTksMTEtMS4yMjUsMjEuODIzLTguMzEzLDI5LjQ3IiBmaWxsPSJub25lIiBzdHJva2U9IiMwMDAwMDAiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLW1pdGVybGltaXQ9IjEwIiBzdHJva2Utd2lkdGg9IjgiLz48cGF0aCBkPSJNMjYwLjEwNCwyMDQuODk2ICBjMy40NzktMjcuOTQ1LDIuNTg0LTU2LjkxNi0zLjI4OS04Ni4wNDFsLTAuMDMzLDAuMDAyYy04LjY5My00My4xMTItNDAuMDMxLTc1Ljg3OC03OS4xMjktODguNDEzIiBmaWxsPSJub25lIiBzdHJva2U9IiMwMDAwMDAiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLW1pdGVybGltaXQ9IjEwIiBzdHJva2Utd2lkdGg9IjgiLz48L3N2Zz4=";

function getCornerRadius(options) {
    const radius = Number(options.cornerRadius);
    return radius > 0 ? Math.min(radius, options.width / 2, options.height / 2) : 0;
}

// Stroke alignment of the border positions. Without position, the border is centered on the edge of the field, as always.
const BORDER_ALIGNMENTS = {inside: 1, outside: 0};

function setFieldBorder(box, border) {
    const width = Number(border?.width);
    if (width > 0)
    {
        const alignment = BORDER_ALIGNMENTS[border.position];
        box.stroke({width: width, color: hexColorToSignedNumber(border.color), ...(alignment !== undefined ? {alignment} : {})});
    }
}

/**
 * Space between the field box and its content, in pixels: a number for all sides, or {top, right, bottom, left}.
 */
function getPadding(options) {
    const size = value => Math.max(0, Number(value) || 0);
    const padding = options.padding;
    if (padding !== null && typeof padding === 'object') {
        return {top: size(padding.top), right: size(padding.right), bottom: size(padding.bottom), left: size(padding.left)};
    }
    return {top: size(padding), right: size(padding), bottom: size(padding), left: size(padding)};
}

const hasPadding = padding => padding.top > 0 || padding.right > 0 || padding.bottom > 0 || padding.left > 0;

/**
 * Size of the content area of a field: its box without the padding.
 */
function getContentSize(width, height, padding) {
    return {
        width: Math.max(1, width - padding.left - padding.right),
        height: Math.max(1, height - padding.top - padding.bottom)
    };
}

/**
 * Fill the padding of a code with its background color, as its quiet zone.
 */
function addQuietZone(fieldContainer, options, padding) {
    if (hasPadding(padding) && options.colorFill !== undefined && options.colorFill !== '' && options.colorFill !== -1) {
        const zone = new PIXI.Graphics();
        zone.rect(0, 0, options.width, options.height).fill(hexColorToSignedNumber(options.colorFill));
        fieldContainer.addChild(zone);
    }
}

function createTextField(options, scale = 1)
{
    options.type = 'label';
    const fieldContainer = new PIXI.Container();
    const text = new PIXI.Text({text: options.value});
    let style = [];
    style['fill'] = options.color ? hexColorToSignedNumber(options.color) : 0x000000;
    style['fontFamily'] = options.fontFamily ? options.fontFamily : 'Verdana';
    style['fontSize'] = options.fontSize ? options.fontSize : '12pt';
    if (options.fontStyle) {
        if (options.fontStyle === "Normal" || options.fontStyle === "Italic") {
            style['fontStyle'] = options.fontStyle;
            style['fontWeight'] = "Normal";
        } else if (options.fontStyle === "Bold") {
            style['fontStyle'] = "Normal";
            style['fontWeight'] = "Bold";
        } else if (options.fontStyle === "BoldItalic") {
            style['fontStyle'] = "Italic";
            style['fontWeight'] = "Bold";
        }
    } else {
        options.fontStyle = "Normal";
    }
    text.style = style;
    text.resolution = scale;
    const padding = getPadding(options);
    // Room for the text
    const content = getContentSize(options.width, options.height, padding);
    if (options.wordBreak) {
        text.style.wordWrap = true;
        text.style.wordWrapWidth = content.width;
        text.style.breakWords = true;
    }
    let scaled = false;
    if (options.scaleFont === true || options.scaleFont === 'always') {
        // The text always fills the field
        text.width = content.width;
        text.height = content.height;
        scaled = true;
    } else if (options.scaleFont === 'exceed' && !options.autoSize) {
        // The configured font size is kept, unless the text is too large: then it is shrunk, without distortion
        const ratio = Math.min(content.width / text.width, content.height / text.height);
        if (ratio < 1) {
            text.width = text.width * ratio;
            text.height = text.height * ratio;
            scaled = true;
        }
    }
    // The text as it should be, before it is truncated
    const full = text.text;
    if (!options.autoSize && !scaled) {
        while ((text.width > content.width || (options.wordBreak && text.height > content.height)) && text.text.length > 0) {
            text.text = text.text.substring(0, text.text.length - 1);
        }
    }

    if (options.colorFill !== '' && options.colorFill !== undefined) {
        const width = options.autoSize ? text.width + padding.left + padding.right : options.width;
        const height = options.autoSize ? text.height + padding.top + padding.bottom : options.height;
        // Edges and middle of the room for the text
        const left = padding.left, right = width - padding.right, center = (left + right) / 2;
        const top = padding.top, bottom = height - padding.bottom, middle = (top + bottom) / 2;

        if (options.align === 'TopLeft') {
            text.anchor.set(0, 0);
            text.position.set(left, top);
        } else if (options.align === 'TopCenter') {
            text.anchor.set(0.5, 0);
            text.position.set(center, top);
        } else if (options.align === 'TopRight') {
            text.anchor.set(1, 0);
            text.position.set(right, top);
        } else if (options.align === 'MiddleLeft') {
            text.anchor.set(0, 0.5);
            text.position.set(left, middle);
        } else if (options.align === 'MiddleCenter') {
            text.anchor.set(0.5, 0.5);
            text.position.set(center, middle);
        } else if (options.align === 'MiddleRight') {
            text.anchor.set(1, 0.5);
            text.position.set(right, middle);
        } else if (options.align === 'BottomLeft') {
            text.anchor.set(0, 1);
            text.position.set(left, bottom);
        } else if (options.align === 'BottomCenter') {
            text.anchor.set(0.5, 1);
            text.position.set(center, bottom);
        } else if (options.align === 'BottomRight') {
            text.anchor.set(1, 1);
            text.position.set(right, bottom);
        } else {
            text.position.set(left, top);
        }

        const bg = new PIXI.Graphics();
        let alpha = 1;
        if (options.colorFill === -1) {
            alpha = 0;
        }
        bg.rect(0, 0, width, height).fill({color: hexColorToSignedNumber(options.colorFill), alpha: alpha});
        setFieldBorder(bg, options.border);
        fieldContainer.addChild(bg);

        options.width = width;
        options.height = height;
    } else if (hasPadding(padding)) {
        text.position.set(padding.left, padding.top);
    }
    fieldContainer.position.set(options.x, options.y);
    fieldContainer.options = options;

    if (options.rotation != 0) {
        fieldContainer.rotation = options.rotation;
    }
    fieldContainer.addChild(text);
    if (options.underline) {
        fieldContainer.addChild(createUnderline(text, style['fill']));
    }
    if (text.text !== full) {
        // Reported by setCardData, so that a card is not printed with a cut text
        fieldContainer.overflow = {printed: text.text};
    }
    return fieldContainer;
}

/**
 * PixiJS cannot underline a text: draw a line below each line of text.
 */
function createUnderline(text, color) {
    const underline = new PIXI.Graphics();
    const metrics = PIXI.CanvasTextMetrics.measureText(text.text, text.style);
    const thickness = Math.max(1, metrics.fontProperties.fontSize / 15);
    const left = text.position.x - text.anchor.x * text.width;
    const top = text.position.y - text.anchor.y * text.height;
    metrics.lines.forEach((line, index) => {
        if (line.trim() !== '') {
            const y = index * metrics.lineHeight + (metrics.lineHeight - metrics.fontProperties.fontSize) / 2 + metrics.fontProperties.ascent + thickness;
            underline.rect(left, top + y * text.scale.y, metrics.lineWidths[index] * text.scale.x, thickness * text.scale.y).fill(color);
        }
    });
    return underline;
}

/**
 * Encoded size, in pixels, so that each module has a whole number of pixels, at least as many as once rendered.
 */
function fitModules(bwopts, renderedSize) {
    const modules = bwipjs.raw(bwopts)[0].pixx;
    bwopts.scale = Math.max(2, Math.ceil(renderedSize / modules));
    return modules * bwopts.scale;
}

/**
 * Draw a QR code in its configured box, whatever the length of its text.
 */
async function createFixedQRCode(options, bwopts, renderScale) {
    const fieldContainer = new PIXI.Container();
    // Keeps the whole box selectable, even when there is nothing to draw
    const box = new PIXI.Graphics();
    box.rect(0, 0, options.width, options.height);
    box.fill({color: 0xffffff, alpha: 0});
    fieldContainer.addChild(box);

    const padding = getPadding(options);
    addQuietZone(fieldContainer, options, padding);
    if (options.value) {
        try {
            const content = getContentSize(options.width, options.height, padding);
            const size = Math.min(content.width, content.height);
            const encodedSize = fitModules(bwopts, size * renderScale);
            const sprite = new PIXI.Sprite(await createTextureFromDataUrl((await encodeBwip(bwopts, encodedSize, encodedSize)).url));
            sprite.width = size;
            sprite.height = size;
            sprite.position.set(padding.left + (content.width - size) / 2, padding.top + (content.height - size) / 2);
            fieldContainer.addChild(sprite);
        } catch (e) {
            // The text is too long, most likely
            console.error("jscardrendering : Error during bwipjs generation", e);
            fieldContainer.renderError = e?.message || String(e);
        }
    }

    fieldContainer.position.set(options.x, options.y);
    fieldContainer.options = options;
    if (options.rotation != 0) {
        fieldContainer.rotation = options.rotation;
    }
    return fieldContainer;
}

/**
 * Draw a barcode and its text in the configured box.
 */
async function createBarcodeWithText(options, bwopts, renderScale) {
    const padding = getPadding(options);
    const content = getContentSize(options.width, options.height, padding);
    const raw = bwipjs.raw(bwopts)[0];
    const modules = raw.sbs ? raw.sbs.reduce((total, width) => total + width, 0) : raw.pixx;
    const scale = Math.max(2, Math.ceil(content.width * renderScale / modules));
    // Size of a card pixel in points, for this barcode
    const unit = modules / content.width;
    const textSize = Math.min(Number(options.textSize) > 0 ? Number(options.textSize) : 12, content.height / 2);
    const encoded = await encodeBwip({
        ...bwopts,
        includetext: true,
        // Retail barcodes have their own text layout
        ...(/^(ean|upc|is[bms]n)/.test(bwopts.bcid) ? {} : {textxalign: 'center'}),
        textsize: textSize * unit,
        height: (content.height - textSize) * unit / 72 * 25.4,
        scale: scale
    }, modules * scale, Math.ceil(content.height * unit * scale));

    const sprite = new PIXI.Sprite(await createTextureFromDataUrl(encoded.url));
    sprite.width = content.width;
    sprite.height = content.height;
    sprite.position.set(padding.left, padding.top);
    const fieldContainer = new PIXI.Container();
    addQuietZone(fieldContainer, options, padding);
    fieldContainer.addChild(sprite);
    fieldContainer.position.set(options.x, options.y);
    fieldContainer.options = options;
    if (options.rotation != 0) {
        fieldContainer.rotation = options.rotation;
    }
    return fieldContainer;
}

async function encodeBwip(bwopts, width, height) {
    if (bwipjs.toCanvas) {
        const canvas = createPlatformCanvas(width, height);
        bwipjs.toCanvas(canvas, bwopts);
        return {url: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height};
    }
    const png = await bwipjs.toBuffer(bwopts);
    return {url: "data:image/png;base64," + png.toString("base64"), width, height};
}

async function createBwipSprint(options, bwopts, dpi = 300) {
    try {
        const padding = getPadding(options);
        const content = getContentSize(options.width ? options.width : 100, options.height ? options.height : 100, padding);
        let height = content.height;
        let width = content.width;

        if (!bwopts.height) {
            bwopts.height = inchToMillimeter(pixelToInch(height, dpi));
        }
        if (!bwopts.width) {
            bwopts.width = inchToMillimeter(pixelToInch(width, dpi));
        }

        const encoded = await encodeBwip(bwopts, width, height);
        height = encoded.height;
        width = encoded.width;
        const texture = await createTextureFromDataUrl(encoded.url);
        const sprite = new PIXI.Sprite(texture);
        sprite.height = height;
        sprite.width = width;
        sprite.position.set(padding.left, padding.top);
        options.height = height + padding.top + padding.bottom;
        options.width = width + padding.left + padding.right;

        // PixiJS 8 sprites cannot have children: wrap it in a container, so that the selection box can be added to the field.
        const fieldContainer = new PIXI.Container();
        addQuietZone(fieldContainer, options, padding);
        fieldContainer.addChild(sprite);
        fieldContainer.position.set(options.x, options.y);
        fieldContainer.options = options;
        if (options.rotation != 0) {
            fieldContainer.rotation = options.rotation;
        }
        return fieldContainer;
    } catch (e) {
        console.log(e);
        console.error("jscardrendering : Error during bwipjs generation");
    }
}

async function createBarcodeField(options, dpi = 300, renderScale = 1)
{
    options.type = 'barcode';
    const bwopts = {
        bcid:        options.fontFamily,
        text:        options.value,
        includetext: false,
        backgroundcolor: (options.colorFill && options.colorFill !== -1) ? decimalToHexColor(hexColorToSignedNumber(options.colorFill)) : null,
        barcolor: decimalToHexColor(hexColorToSignedNumber(options.color))
    };
    if (options.showText) {
        try {
            return await createBarcodeWithText(options, bwopts, renderScale);
        } catch (e) {
            console.error("jscardrendering : Error during bwipjs generation", e);
            return undefined;
        }
    }
    return await createBwipSprint(options, bwopts, dpi);
}

async function createQRCodeField(options, dpi = 300, renderScale = 1)
{
    options.type = 'qrcode';
    const bwopts = {
        bcid:        'qrcode',
        text:        options.value,
        includetext: false,
        backgroundcolor: (options.colorFill && options.colorFill !== -1) ? decimalToHexColor(hexColorToSignedNumber(options.colorFill)) : null,
        barcolor: decimalToHexColor(hexColorToSignedNumber(options.color)),
        eclevel: options.ecLevel
    };
    if (options.content) {
        return await createFixedQRCode(options, bwopts, renderScale);
    }
    return await createBwipSprint(options, bwopts, dpi);
}

async function createPDF417Field(options, dpi = 300)
{
    options.type = 'pdf417';
    const bwopts = {
        bcid:        'pdf417',
        text:        options.value,
        includetext: true,
        textxalign:  'center',
        backgroundcolor: (options.colorFill && options.colorFill !== -1) ? decimalToHexColor(hexColorToSignedNumber(options.colorFill)) : null,
        barcolor: decimalToHexColor(hexColorToSignedNumber(options.color)),
        eclevel: options.ecLevel
    };
    return await createBwipSprint(options, bwopts, dpi);
}

async function createDatamatrixField(options, dpi = 300)
{
    options.type = 'datamatrix';
    options.sizeIdx = Number(options.sizeIdx);
    options.scheme = Number(options.scheme);
    const bwopts = {
        text:        options.value,
        includetext: true,
        textxalign:  'center',
        backgroundcolor: (options.colorFill && options.colorFill !== -1) ? decimalToHexColor(hexColorToSignedNumber(options.colorFill)) : null,
        barcolor: decimalToHexColor(hexColorToSignedNumber(options.color))
    };
    
    if (options.scheme === 0)
    {
        //ASCII
        if (options.sizeIdx === -2 || (options.sizeIdx >= 0 && options.sizeIdx <= 23) )
        {
            //Square
            bwopts.bcid = "datamatrix";
            bwopts.format = "square";
            if (options.sizeIdx !== -2)
                bwopts.version = CardHelper.getDataMatrixSizeIdx().find(idx => idx.value === options.sizeIdx).label;
        }
        else if (options.sizeIdx === -3 || (options.sizeIdx >= 24 && options.sizeIdx <= 29) )
        {
            //Rectangle
            bwopts.bcid = "datamatrixrectangular";
            bwopts.format = "rectangle";
            if (options.sizeIdx !== -3)
                bwopts.version = CardHelper.getDataMatrixSizeIdx().find(idx => idx.value === options.sizeIdx).label;
        }
    }
    else if (options.scheme === 6)
    {
        bwopts.bcid = "gs1datamatrix";
        if (options.sizeIdx === -2 || (options.sizeIdx >= 0 && options.sizeIdx <= 23) )
        {
            bwopts.format = "square";
            if (options.sizeIdx !== -2)
                bwopts.version = CardHelper.getDataMatrixSizeIdx().find(idx => idx.value === options.sizeIdx).label;
        }
        else if (options.sizeIdx === -3 || (options.sizeIdx >= 24 && options.sizeIdx <= 29) )
        {
            bwopts.format = "rectangle";
            if (options.sizeIdx !== -3)
                bwopts.version = CardHelper.getDataMatrixSizeIdx().find(idx => idx.value === options.sizeIdx).label;
        }   
    }
    return await createBwipSprint(options, bwopts, dpi);
}

async function createFingerprintField(options)
{
    options.type = 'fingerprint';
    let texture;
    try {
        texture = await createTextureFromDataUrl(fingerimg);
    }
    catch (error) {
        console.error("createFingerprintField: failed to load the fingerprint image. Using a white texture as fallback.", error);
        texture = PIXI.Texture.WHITE;
    }

    const fieldContainer = new PIXI.Container();
    const sprite = new PIXI.Sprite(texture);
    const padding = getPadding(options);
    const content = getContentSize(options.width, options.height, padding);
    sprite.width = content.width;
    sprite.height = content.height;
    if (hasPadding(padding)) {
        sprite.position.set(padding.left, padding.top);
    }
    if (options.rotation != 0)
    {
        sprite.rotation = options.rotation;
    }
    fieldContainer.addChild(sprite);

    const box = new PIXI.Graphics();
    box.rect(0, 0, options.width, options.height).fill({color: 0x000000, alpha: 0});
    setFieldBorder(box, options.border);
    fieldContainer.addChild(box);

    fieldContainer.position.set(options.x, options.y);
    fieldContainer.options = options;
    return fieldContainer;
}

const SAFE_IMAGE_DATA_URL = /^data:image\/(?:png|jpeg|gif|webp|bmp|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/i;

async function createTextureFromDataUrl(url) {
    const normalizedUrl = normalizeDataUrl(url);

    if (typeof normalizedUrl !== 'string' || normalizedUrl.length === 0) {
        throw new Error("createTextureFromDataUrl: invalid image source");
    }

    // Pictures are embedded in templates/card data, which may come from untrusted callers (eg. the printing worker
    // render API). Only inline base64 images are accepted: any other value (http(s) URL, file path, blob:...) would be
    // fetched or opened by the loader, allowing SSRF, local file reads or crashing the Node.js process.
    if (!SAFE_IMAGE_DATA_URL.test(normalizedUrl)) {
        throw new Error("createTextureFromDataUrl: unsupported image source, only base64 image data URLs are allowed");
    }

    // Data URLs (eg. holder photos) are unique per card: never put them in the global PIXI.Assets cache,
    // which would keep every image (and its huge string key) forever. The texture is owned by the field
    // and released with it.
    return createUncachedTexture(normalizedUrl);
}

async function createUncachedTexture(url) {
    // Use the environment load parser (browser image loader, @pixi/node base64 loader, svg...) directly:
    // PIXI.Assets.load() would keep the asset in Cache, in the loader promise cache and in the resolver
    // (the latter even after Assets.unload()).
    const loader = PIXI.Assets.loader;
    const asset = { src: url, data: {} };
    const parser = loader.parsers.find(p => p.load && p.test?.(url, asset, loader));
    if (!parser) {
        throw new Error("createTextureFromDataUrl: no loader available for this image type");
    }
    const texture = ensureTexture(await parser.load(url, asset, loader), url);
    // The source is not shared: destroy it (and its GPU texture) together with the texture.
    const source = texture.source;
    texture.once('destroy', () => {
        if (source && !source.destroyed) {
            source.destroy();
        }
    });
    return texture;
}

function normalizeDataUrl(url) {
    if (typeof url !== 'string') {
        return url;
    }

    let normalized = url.trim();
    if (!normalized.startsWith('data:')) {
        return normalized;
    }

    // Keep compatibility with data:image/jpg which some emitters still produce.
    normalized = normalized.replace(/^data:image\/jpg(?=;|,)/i, 'data:image/jpeg');

    // Ignore accidental whitespace/new lines in base64 payload.
    normalized = normalized.replace(/\s+/g, '');
    return normalized;
}

function isRenderableTexture(texture) {
    return (texture instanceof PIXI.Texture)
        && texture.destroyed !== true
        && texture.source !== null
        && texture.source !== undefined;
}

function ensureTexture(resource, sourceUrl) {
    if (isRenderableTexture(resource)) {
        return resource;
    }

    if (resource && isRenderableTexture(resource.texture)) {
        return resource.texture;
    }

    let createdTexture;

    try {
        createdTexture = PIXI.Texture.from(resource);
    }
    catch {
        createdTexture = PIXI.Texture.from(sourceUrl);
    }

    if (isRenderableTexture(createdTexture)) {
        return createdTexture;
    }

    throw new Error("createTextureFromDataUrl: loaded texture has no valid source");
}

/**
 * Part of the image filling the box without being distorted, centered.
 */
function cropTexture(texture, width, height) {
    const scale = Math.max(width / texture.width, height / texture.height);
    const frame = new PIXI.Rectangle(0, 0, Math.min(width / scale, texture.width), Math.min(height / scale, texture.height));
    frame.x = (texture.width - frame.width) / 2;
    frame.y = (texture.height - frame.height) / 2;
    return new PIXI.Texture({source: texture.source, frame: frame});
}

/**
 * Mask with smooth edges, unlike the ones made of PixiJS graphics.
 */
async function createShapeMask(options, width, height, renderScale) {
    const scale = Math.max(1, renderScale) * 2;
    const canvas = PIXI.DOMAdapter.get().createCanvas(Math.ceil(width * scale), Math.ceil(height * scale));
    const context = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    context.fillStyle = '#ffffff';
    context.beginPath();
    if (options.shape === 'ellipse') {
        context.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 2 * Math.PI);
    } else {
        const radius = getCornerRadius({width, height, cornerRadius: options.cornerRadius ?? 10}) * scale;
        context.moveTo(radius, 0);
        context.arcTo(w, 0, w, h, radius);
        context.arcTo(w, h, 0, h, radius);
        context.arcTo(0, h, 0, 0, radius);
        context.arcTo(0, 0, w, 0, radius);
        context.closePath();
    }
    context.fill();
    const mask = new PIXI.Sprite(await createTextureFromDataUrl(canvas.toDataURL('image/png')));
    mask.width = width;
    mask.height = height;
    return mask;
}

/**
 * Draw a picture in its configured box, without distorting it and/or with a shape.
 */
async function createFittedPicture(options, texture, renderScale) {
    const padding = getPadding(options);
    if (options.fit === 'scale' && texture.width > 0 && texture.height > 0) {
        // The box itself follows the picture ratio: the largest box keeping it that fits in the requested size
        const available = getContentSize(options.width, options.height, padding);
        const scale = Math.min(available.width / texture.width, available.height / texture.height);
        options.width = Math.max(1, Math.round(texture.width * scale)) + padding.left + padding.right;
        options.height = Math.max(1, Math.round(texture.height * scale)) + padding.top + padding.bottom;
    }
    const {width, height} = options;
    const content = getContentSize(width, height, padding);
    const fieldContainer = new PIXI.Container();
    const picture = {x: padding.left, y: padding.top, width: content.width, height: content.height};
    if (options.fit === 'cover') {
        texture = cropTexture(texture, content.width, content.height);
    } else if (options.fit === 'contain') {
        const scale = Math.min(content.width / texture.width, content.height / texture.height);
        picture.width = texture.width * scale;
        picture.height = texture.height * scale;
        picture.x = padding.left + (content.width - picture.width) / 2;
        picture.y = padding.top + (content.height - picture.height) / 2;
    }

    const sprite = new PIXI.Sprite(texture);
    sprite.width = picture.width;
    sprite.height = picture.height;
    sprite.position.set(picture.x, picture.y);
    fieldContainer.addChild(sprite);

    const box = new PIXI.Graphics();
    if (options.shape === 'ellipse') {
        box.ellipse(width / 2, height / 2, width / 2, height / 2);
    } else if (options.shape === 'rounded') {
        box.roundRect(0, 0, width, height, getCornerRadius({width, height, cornerRadius: options.cornerRadius ?? 10}));
    } else {
        box.rect(0, 0, width, height);
    }
    box.fill({color: 0x000000, alpha: 0});
    setFieldBorder(box, options.border);

    if (options.shape === 'ellipse' || options.shape === 'rounded') {
        // The picture has the shape within the padding
        const mask = await createShapeMask(options, content.width, content.height, renderScale);
        mask.position.set(padding.left, padding.top);
        fieldContainer.addChild(mask);
        sprite.mask = mask;
    }
    fieldContainer.addChild(box);

    fieldContainer.position.set(options.x, options.y);
    fieldContainer.options = options;
    if (options.rotation != 0) {
        fieldContainer.rotation = options.rotation;
    }
    return fieldContainer;
}

async function createPictureField(options, createOpt, renderScale = 1)
{
    options.type = 'picture';
    let texture = undefined;
    // Reported by setCardData: the picture is drawn blank
    let renderError = undefined;
    if (options.value) {
        try {
            texture = await createTextureFromDataUrl(options.value);
        }
        catch (error) {
            console.error("createPictureField: failed to create texture from provided value", error);
            renderError = error?.message || String(error);
        }
    }
    if (!texture) {
        console.warn("createPictureField: No texture could be created from the provided value. Using a white texture as fallback.");
        texture = PIXI.Texture.WHITE;
    }

    if (!isRenderableTexture(texture)) {
        console.warn("createPictureField: Invalid texture source after loading. Using a white texture as fallback.");
        texture = PIXI.Texture.WHITE;
    }

    if (['cover', 'contain', 'scale'].includes(options.fit) || ['rounded', 'ellipse'].includes(options.shape)) {
        const fitted = await createFittedPicture(options, texture, renderScale);
        fitted.renderError = renderError;
        return fitted;
    }

    const fieldContainer = new PIXI.Container();
    const sprite = new PIXI.Sprite(texture);
    const padding = getPadding(options);

    const box = new PIXI.Graphics();
    const configureImage = () =>
    {
        const autoSizeImg = createOpt && createOpt.autoSizeImg;
        if (autoSizeImg)
        {
            if (createOpt.maxWidth && createOpt.maxHeight)
            {
                const xscale = createOpt.maxWidth / sprite.width;
                const yscale = createOpt.maxHeight / sprite.height;

                // We don't want to extend the image, only shrink it if
                // its too big.
                const scale = yscale < xscale ? yscale : xscale;
                if (scale < 1) {
                    // fieldContainer.scale = new PIXI.Point(scale, scale);
                    // we change size instead of scaling the container, because scaling will not be permanent (eg. resize operation, ...)
                    sprite.width = sprite.width * scale;
                    sprite.height = sprite.height * scale;
                }
            }
        }
        else
        {
            const content = getContentSize(options.width, options.height, padding);
            sprite.width = content.width;
            sprite.height = content.height;
        }
        if (hasPadding(padding)) {
            sprite.position.set(padding.left, padding.top);
        }
        options.width = sprite.width + padding.left + padding.right;
        options.height = sprite.height + padding.top + padding.bottom;
        box.rect(0, 0, options.width, options.height).fill({color: 0x000000, alpha: 0});
        setFieldBorder(box, options.border);
        fieldContainer.addChild(sprite);

        fieldContainer.position.set(options.x, options.y);
        fieldContainer.options = options;

        if (options.rotation != 0)
        {
            fieldContainer.rotation = options.rotation;
        }
    };
    // Image is ready, apply options etc now.
    if (texture.width > 0 && texture.height > 0)
    {
        configureImage();
    }
    // Or we set a callback to configure the image when
    // the texture is loaded.
    else if (texture.source && texture.source.once)
    {
        texture.source.once("update", configureImage);
    }
    else
    {
        configureImage();
    }
    fieldContainer.addChild(box);
    fieldContainer.renderError = renderError;
    return fieldContainer;
}

function createRectangleShapeField(options)
{
    options.type = 'rectangle';
    const fieldContainer = new PIXI.Container();
    const rectangle = new PIXI.Graphics();
    fieldContainer.options = options;
    let alpha = 1;
    if (options.color === -1) {
        alpha = 0;
    }
    const radius = getCornerRadius(options);
    if (radius > 0) {
        rectangle.roundRect(0, 0, options.width, options.height, radius);
    } else {
        rectangle.rect(0, 0, options.width, options.height);
    }
    rectangle.fill({color: hexColorToSignedNumber(options.color), alpha: alpha});
    setFieldBorder(rectangle, options.border);
    fieldContainer.position.set(options.x, options.y);
    if (options.rotation != 0)
    {
        fieldContainer.rotation = options.rotation;
    }
    fieldContainer.addChild(rectangle);
    return fieldContainer;
}

function createTriangleShapeField(options)
{
    options.type = 'triangle';
    const fieldContainer = new PIXI.Container();
    const triangle = new PIXI.Graphics();
    fieldContainer.options = options;
    let alpha = 1;
    if (options.color === -1) {
        alpha = 0;
    }
    triangle.moveTo(0, options.height)
            .lineTo(options.width / 2, 0)
            .lineTo(options.width, options.height)
            .closePath()
            .fill({color: hexColorToSignedNumber(options.color), alpha: alpha});
    setFieldBorder(triangle, options.border);
    fieldContainer.position.set(options.x, options.y);
    if (options.rotation != 0)
    {
        fieldContainer.rotation = options.rotation;
    }
    fieldContainer.addChild(triangle);
    return fieldContainer;
}

/**
 * Create a free shape: a polygon with straight edges.
 *
 * options.points are fractions (0 to 1) of the field width/height, so resizing the field scales the shape.
 */
function createLineShapeField(options, design = false)
{
    options.type = 'line';
    const points = options.points;
    if (!Array.isArray(points) || points.length !== 2 || !points.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y))) {
        console.error("createLineShapeField: 2 points with numeric coordinates are required");
        return null;
    }

    const fieldContainer = new PIXI.Container();
    const line = new PIXI.Graphics();
    fieldContainer.options = options;
    const draw = stroke => line.moveTo(points[0].x * options.width, points[0].y * options.height)
        .lineTo(points[1].x * options.width, points[1].y * options.height)
        .stroke(stroke);
    const width = Number(options.lineWidth) > 0 ? Number(options.lineWidth) : 1;
    if (design) {
        // Easier to click
        draw({width: Math.max(width, 10), color: 0xffffff, alpha: 0});
    }
    draw({width: width, color: hexColorToSignedNumber(options.color)});
    fieldContainer.position.set(options.x, options.y);
    if (options.rotation != 0)
    {
        fieldContainer.rotation = options.rotation;
    }
    fieldContainer.addChild(line);
    return fieldContainer;
}

function createPolygonShapeField(options)
{
    options.type = 'polygon';
    const points = options.points;
    if (!Array.isArray(points) || points.length < 3 || !points.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y))) {
        console.error("createPolygonShapeField: at least 3 points with numeric coordinates are required");
        return null;
    }

    const fieldContainer = new PIXI.Container();
    const polygon = new PIXI.Graphics();
    fieldContainer.options = options;
    let alpha = 1;
    if (options.color === -1) {
        alpha = 0;
    }
    polygon.poly(points.flatMap(p => [p.x * options.width, p.y * options.height]), true)
        .fill({color: hexColorToSignedNumber(options.color), alpha: alpha});
    setFieldBorder(polygon, options.border);
    fieldContainer.position.set(options.x, options.y);
    if (options.rotation != 0)
    {
        fieldContainer.rotation = options.rotation;
    }
    fieldContainer.addChild(polygon);
    return fieldContainer;
}

function createCircleShapeField(options)
{
    options.type = 'circle';
    const fieldContainer = new PIXI.Container();
    const circle = new PIXI.Graphics();
    fieldContainer.options = options;
    let alpha = 1;
    if (options.color === -1) {
        alpha = 0;
    }
    circle.ellipse((options.width / 2), (options.height / 2), options.width / 2, options.height / 2).fill({color: hexColorToSignedNumber(options.color), alpha: alpha});
    setFieldBorder(circle, options.border);
    fieldContainer.x = options.x;
    fieldContainer.y = options.y;
    if (options.rotation != 0)
    {
        fieldContainer.rotation = options.rotation;
    }
    fieldContainer.addChild(circle);
    return fieldContainer;
}

export {
    createFingerprintField, createCircleShapeField, createPictureField,
    createQRCodeField, createRectangleShapeField, createTextField, createTriangleShapeField, createPolygonShapeField, createLineShapeField,
    createBarcodeField, createPDF417Field, createDatamatrixField,
    createTextureFromDataUrl
};
