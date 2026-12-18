var g711Payload = 160;
var g722Payload = 160; // 64 kbps, same size as G.711
var g729Payload = 20;
var ipOverhead = 20;
var udpOverhead = 8;
var rtpOverhead = 12;
var ethOverhead = 18;
var ethVlanTag = 4;
var ethPreambleAndGap = 20; // 8 byte preamble + 12 byte interframe gap
var pppOverhead = 7;
var atmOverheadG711 = 65;
var atmOverheadG722 = 65;
var atmOverheadG729 = 46;
var pps = 50;
var signalingPercent = 5;
var commonHeaders = [ "col_ip", "col_udp", "col_rtp" ];
var ethHeaders = [ "col_eth", "col_eth_crc" ];
var pppHeaders = [ "col_ppp", "col_ppp_fcs" ];
var g711Header = "col_codec_g711u"; // also used for G.722
var g729Header = "col_codec_g729";

function populateCcsSelector() {
	for (var i = 2; i < 51; i++) {
		var option = document.createElement("option");
		option.setAttribute("value", i);
		option.text = i;
		document.getElementById('ccs').appendChild(option);
	}
    for (var i = 100; i < 1001; i += 100) {
		var option = document.createElement("option");
		option.setAttribute("value", i);
		option.text = i;
		document.getElementById('ccs').appendChild(option);
	}
}

// Set the inputs from the URL, e.g. ?wan=adsl&codec=g729&calls=20
// Missing or invalid values use the defaults.
function loadFromUrl() {
	var params = new URLSearchParams(window.location.search);
	var wanValid = selectRadio('wan', params.get('wan'));
	var codecValid = selectRadio('codec', params.get('codec'));
	var callsValid = selectCalls(params.get('calls'));
	updateBwCalcs();
	if (!wanValid || !codecValid || !callsValid) {
		updateUrl();
	}
}

// Returns false if a value was given but isn't one of the options
function selectRadio(name, value) {
	var radios = Array.from(document.querySelectorAll('input[type=radio][name=' + name + ']'));
	var match = radios.find(function (radio) { return radio.value === value; });
	var fallback = radios.find(function (radio) { return radio.defaultChecked; });
	(match || fallback).checked = true;
	return Boolean(match) || value === null;
}

function selectCalls(value) {
	var select = document.getElementById('ccs');
	var found = Array.from(select.options).some(function (option) {
		return option.value === value;
	});
	select.value = found ? value : select.options[0].value;
	return found || value === null;
}

// Put the current inputs in the URL so the results can be linked to
function updateUrl() {
	var url = new URL(window.location.href);
	url.searchParams.set('wan', document.querySelector('input[type=radio][name=wan]:checked').value);
	url.searchParams.set('codec', document.querySelector('input[type=radio][name=codec]:checked').value);
	url.searchParams.set('calls', document.getElementById('ccs').value);
	window.history.replaceState(null, '', url);
}

function inputChanged() {
	updateBwCalcs();
	updateUrl();
}

function updateBwCalcs() {
    var codec = document.querySelector('input[type=radio][name=codec]:checked').value;
    var wan = document.querySelector('input[type=radio][name=wan]:checked').value;
	var ccs = document.getElementById('ccs').value;
	var intervalPayload = calculatePayload(codec);
	var wanOverhead = calculateWan(wan,codec);
	var packetSize = intervalPayload + ipOverhead + udpOverhead + rtpOverhead + wanOverhead;
	var callMedia = kbps(packetSize);
	var callSignaling = callMedia * signalingPercent / 100;

	// Per Interval
	document.getElementById('intervalPayload').innerHTML = intervalPayload + " Bytes";
	document.getElementById('intervalIp').innerHTML = ipOverhead + " Bytes";
	document.getElementById('intervalUdp').innerHTML = udpOverhead + " Bytes";
	document.getElementById('intervalRtp').innerHTML = rtpOverhead + " Bytes";
	document.getElementById('intervalWan').innerHTML = wanOverhead + " Bytes";
	document.getElementById('intervalSize').innerHTML = packetSize + " Bytes";

	// Per Call
	document.getElementById('callPps').innerHTML = pps + " pps";
	document.getElementById('callBwCodec').innerHTML = kbps(intervalPayload) + " kbps";
	document.getElementById('callIpOverhead').innerHTML = kbps(ipOverhead) + " kbps";
	document.getElementById('callUdpOverhead').innerHTML = kbps(udpOverhead) + " kbps";
	document.getElementById('callRtpOverhead').innerHTML = kbps(rtpOverhead) + " kbps";
	document.getElementById('callWanOverhead').innerHTML = kbps(wanOverhead) + " kbps";
	document.getElementById('callMedia').innerHTML = callMedia + " kbps";
	document.getElementById('callSignaling').innerHTML = (callSignaling).toFixed(2) + " kbps";
	document.getElementById('callTotal').innerHTML = (callMedia + callSignaling).toFixed(2) + " kbps";

	// Total
	document.getElementById('totalPps').innerHTML = pps * ccs + " pps";
	document.getElementById('totalBwCodec').innerHTML = (kbps(intervalPayload) * ccs).toFixed(2) + " kbps";
	document.getElementById('totalIpOverhead').innerHTML = (kbps(ipOverhead) * ccs).toFixed(2) + " kbps";
	document.getElementById('totalUdpOverhead').innerHTML = (kbps(udpOverhead) * ccs).toFixed(2) + " kbps";
	document.getElementById('totalRtpOverhead').innerHTML = (kbps(rtpOverhead) * ccs).toFixed(2) + " kbps";
	document.getElementById('totalWanOverhead').innerHTML = (kbps(wanOverhead) * ccs).toFixed(2) + " kbps";
	document.getElementById('totalMedia').innerHTML = (callMedia * ccs).toFixed(2) + " kbps";
	document.getElementById('totalSignaling').innerHTML = (callSignaling * ccs).toFixed(2) + " kbps";
	document.getElementById('totalTotal').innerHTML = (callSignaling * ccs + callMedia * ccs).toFixed(2) + " kbps";

	updateEthNote(wan, packetSize, ccs);
	updateHeaders(wan,codec);
}

// Total bitrate (media + signaling) with Ethernet overhead the main results leave out
function updateEthNote(wan, packetSize, ccs) {
	document.getElementById('ethNote').style.display = (wan == "eth") ? "block" : "none";
	if (wan != "eth") {
		return;
	}
	var extraBytes = {
		Base: 0,
		Vlan: ethVlanTag,
		Wire: ethPreambleAndGap,
		Both: ethVlanTag + ethPreambleAndGap
	};
	for (var row in extraBytes) {
		var perCall = kbps(packetSize + extraBytes[row]) * (1 + signalingPercent / 100);
		document.getElementById('ethCall' + row).innerHTML = perCall.toFixed(2) + " kbps";
		document.getElementById('ethTotal' + row).innerHTML = (perCall * ccs).toFixed(2) + " kbps";
	}
}

function updateHeaders(wan,codec) {
	hideHeaders();
	updatePayloadLabels(codec);
	if (wan == "adsl" && (codec == "g711u" || codec == "g722")) {
		document.getElementById('adsl_g711u').style.display = "table";
	}
	else if (wan == "adsl" && codec == "g729"){
		document.getElementById('adsl_g729').style.display = "table";
	}
	else {
		var visibleHeaders = commonHeaders;
		if (wan == "eth") {
			visibleHeaders = visibleHeaders.concat(ethHeaders);
		}
		else if (wan == "t1ppp") {
			visibleHeaders = visibleHeaders.concat(pppHeaders);
		}
		if (codec == "g711u" || codec == "g722") {
			visibleHeaders.push(g711Header);
		}
		else if (codec == "g729") {
			visibleHeaders.push(g729Header);
		}
		for (i = 0; i < visibleHeaders.length; i++) {
			document.getElementById(visibleHeaders[i]).style.display = "table-cell";
		}
	}
}

// G.711 and G.722 have the same packet layout, so they share the same cells
function updatePayloadLabels(codec) {
	var label = (codec == "g722") ? "G.722 Payload" : "G.711u Payload";
	document.querySelectorAll('.payload-160').forEach(function (element) {
		element.textContent = label;
	});
}

function hideHeaders() {
	document.getElementById('adsl_g711u').style.display = "none";
	document.getElementById('adsl_g729').style.display = "none";
	var headers = commonHeaders.concat(ethHeaders).concat(pppHeaders);
	headers.push(g729Header);
	headers.push(g711Header);
	for (i = 0; i < headers.length; i++) {
		document.getElementById(headers[i]).style.display = "none";
	}
}

function kbps(intervalBytes) {
	return (intervalBytes * pps * 8) / 1000;
}

function calculatePayload(codec) {
	if (codec == "g711u") {
		return g711Payload;
	}
	else if (codec == "g722") {
		return g722Payload;
	}
	else if (codec == "g729") {
		return g729Payload;
	}
	else {
		return null;
	}
}

function calculateWan(wan,codec) {
	if (wan == "eth") {
		return ethOverhead;
	}
	else if (wan == "t1ppp") {
		return pppOverhead;
	}
	else if (wan == "adsl") {
		if (codec == "g711u") {
			return atmOverheadG711;
		}
		else if (codec == "g722") {
			return atmOverheadG722;
		}
		else if (codec == "g729") {
			return atmOverheadG729;
		}
	}
}